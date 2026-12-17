"""Verify recovery in a disposable repository. No production state is changed."""
from pathlib import Path
import json, subprocess, tempfile
with tempfile.TemporaryDirectory() as tmp:
    def run(*args, code=0):
        r=subprocess.run(args,cwd=tmp,text=True,capture_output=True)
        assert r.returncode==code,(r.stdout,r.stderr)
        return r.stdout
    tool=str(Path('tools/revision.py').resolve())
    lock=str(Path('tools/revision-lock.sh').resolve())
    def write(*args,code=0):
        return run('sh',lock,'python3',tool,*args,code=code)
    run('git','init','-q')
    run('sh',lock,'sh',lock,'true',code=73)
    d=Path(tmp)/'docs/revision-20261217'
    d.mkdir(parents=True)
    mirror=d.parent/'revision-checkpoint.json'
    (d/'progress.json').write_text(json.dumps(dict(tasks=[
        dict(id='R00.01',stage='R00',status='todo'),dict(id='R00.02',stage='R00',status='todo')])))
    (d/'test').write_text('proof')
    run('git','add','docs')
    run('git','-c','user.name=Fixture','-c','user.email=test@example.invalid','commit','-qm','revision/R00.01 demo')
    args=['step4','step3','step5','pass','pending','none','retry-step4','docs/revision-20261217/test']
    write('R00.01','verifying',*args)
    mirror.write_text('{')
    assert 'retry-step4' in run('python3',tool,'resume')
    write('repair')
    assert json.loads(mirror.read_text())['status']=='verifying'
    write('R00.01','completed',*args)
    assert 'R00.02' in run('python3',tool,'resume')
    write('R00.01','in_progress',*args,code=1)
    (d/'test').unlink()
    run('python3',tool,'resume',code=1)
    assert not (Path(tmp)/'.git/bu-revision.lock').exists()
    print('PASS: lock contention, cleanup, failed mirror, exact retry, completed skip, lost proof')
