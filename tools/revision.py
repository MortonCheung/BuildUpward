"""Record a single revision step. Run under the checkout's bu-revision.lock."""
import json, os, subprocess, sys, tempfile
from pathlib import Path

def git(*args):
    return subprocess.check_output(['git',*args],text=True).strip()

def save(path,data):
    with tempfile.NamedTemporaryFile(mode='w',dir=path.parent,delete=False) as f:
        f.write(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    os.replace(f.name,path)

root=Path('docs/revision-20261217')
file=root/'progress.json'
checkpoint=Path('docs/revision-checkpoint.json')
queue=json.loads(file.read_text())
tid,status,step,done,todo,tests,pending,issues,first,*proof=sys.argv[1:]
head=git('rev-parse','HEAD')
states={'in_progress':'running','verifying':'partial','blocked':'blocked','completed':'passed'}
previous=None
for t in queue['tasks']:
    t.setdefault('state','pending')
    t.setdefault('dependencies',[previous] if previous and t['id']!='R00.02' else [])
    if t['id']==tid: task=t
    previous=t['id']
if status=='completed':
    assert proof and all(Path(p).exists() for p in proof)
    assert git('log','-1','--format=%s').startswith('revision/'+tid+' ')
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
