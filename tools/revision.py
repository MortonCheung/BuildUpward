"""Record a single revision step. Run under the checkout's bu-revision.lock."""
import json, os, subprocess, sys, tempfile
from pathlib import Path

def git(*args):
    return subprocess.check_output(['git',*args],text=True).strip()

def save(path,data):
    with tempfile.NamedTemporaryFile(mode='w',dir=path.parent,delete=False) as f:
        f.write(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
        f.flush()
        os.fsync(f.fileno())
    os.replace(f.name,path)

root=Path('docs/revision-20261217')
file=root/'progress.json'
checkpoint=Path('docs/revision-checkpoint.json')
queue=json.loads(file.read_text())
def require_lock():
    lock = Path(git('rev-parse','--git-common-dir')) / 'bu-revision.lock'
    pid, host, _ = (lock/'owner').read_text().split()
    if (pid != os.environ.get('BU_REVISION_PID') or
            host != subprocess.check_output(['hostname'],text=True).strip()):
        sys.exit('Owner mismatch')
    os.kill(int(pid),0)

def earliest():
    for t in queue['tasks']:
        if t['state'] != 'completed' or t['status'] != 'passed':
            return t
        sha = t.get('commit')
        if not sha or not t.get('evidence') or any(not Path(f).is_file() for f in t['evidence']):
            sys.exit('Missing evidence: '+t['id'])
        if not git('show','-s','--format=%s',sha).startswith('revision/'+t['id']+' '):
            sys.exit('Commit mismatch: '+t['id'])
        git('merge-base','--is-ancestor',sha,'HEAD')
    return None

if sys.argv[1:] in (['resume'],['repair']):
    target=earliest()
    current=next(t for t in queue['tasks'] if t['id']==queue['currentTask'])
    try:
        mirror=json.loads(checkpoint.read_text())
    except (FileNotFoundError,json.JSONDecodeError):
        mirror=None
    if mirror!=current['checkpoint']:
        if sys.argv[1]=='repair':
            require_lock()
            save(checkpoint,current['checkpoint'])
        else:
            print('Derived checkpoint stale. Compare git status, then repair under lock.')
    print(git('status','-sb'))
    print(json.dumps(target or {'status':'completed'},ensure_ascii=False,indent=2))
    sys.exit()

require_lock()
tid,status,step,done,todo,tests,pending,issues,first,*proof=sys.argv[1:]
head=git('rev-parse','HEAD')
states={'in_progress':'running','verifying':'partial','blocked':'blocked','completed':'passed'}
previous=None
for t in queue['tasks']:
    t.setdefault('state','pending')
    t.setdefault('dependencies',[previous] if previous and t['id']!='R00.02' else [])
    if t['id']==tid: task=t
    previous=t['id']
if earliest() != task:
    sys.exit('Unexpected task order or already completed')
if status=='completed':
    if not proof or not all(Path(p).is_file() for p in proof): sys.exit("Missing evidence")
    if not git('log','-1','--format=%s').startswith('revision/'+tid+' '): sys.exit('Wrong HEAD')
    task['commit']=head
task.update(status=states[status],state=status,next=first,evidence=proof)
queue.update(currentTask=tid,designReview='docs/revision-decisions.md')
changes=git('status','--short','--untracked-files=normal').splitlines()
data=dict(stage=task['stage'],task=tid,status=status,step=step,done=done,remaining=todo,
          files=changes,branch=git('branch','--show-current'),head=head,tests=tests,
          pendingTests=pending,issues=issues,next=first,evidence=proof)
task['checkpoint']=data
save(file,queue)
save(checkpoint,data)
