"""Run the real coordinator against a fake queue, trainer and service manager."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


class Night(unittest.TestCase):
    def test_service_ownership(self):
        for state,queue,check,train,expected in [
            ('active','[]',0,0,['stop','train','start']),
            ('active','[]',0,1,['stop','train','start']),
            ('inactive','[]',0,1,['train']),
            ('active','[1]',0,0,[]),
            ('active','[]',1,0,[]),
        ]:
            with self.subTest(state=state,queue=queue,check=check,train=train), tempfile.TemporaryDirectory() as tmp:
                root=Path(tmp)
                bins=root/'runtime/writer/env/bin'
                bins.mkdir(parents=True)
                script=root/'scripts/writer/night.sh'
                script.parent.mkdir(parents=True)
                shutil.copyfile(Path(__file__).with_name('night.sh'),script)
                mocks={
                    'systemctl': 'case "$2" in is-active) test "$STATE" = active;; *) echo "$2" >> actions;; esac',
                    'curl': """echo '{"queue_running":[], "queue_pending":'"$QUEUE"'}'""",
                    'sleep':'exit 0', 'sha256sum':'exit 0','df':'echo 99999999999',
                    'python': """if [ "$1" = -c ]; then exec /usr/bin/python3 "$@"; fi
if [ "$4" = freeze ]; then exit "$CHECK"; fi
test "$CUDA_VISIBLE_DEVICES" = 0 || exit 3
echo train >> actions
exit "$TRAIN" """
                }
                for name,body in mocks.items():
                    path=bins/name
                    path.write_text('#!/bin/bash\n'+body+'\n')
                    path.chmod(0o700)
                env=dict(os.environ,STATE=state,QUEUE=queue,CHECK=str(check),TRAIN=str(train))
                result=subprocess.run(['bash',script,'run'],env=env)
                log=root/'runtime/writer/actions'
                self.assertEqual(log.read_text().splitlines() if log.exists() else [],expected)
                self.assertEqual(result.returncode==0,not (check or train or queue!='[]'))
                self.assertFalse((root/'runtime/writer/restore-comfy').exists())

    def test_hosted_shift(self):
        import json
        for ready,fail in [(False,0),(True,1),(True,0)]:
            with self.subTest(ready=ready,fail=fail), tempfile.TemporaryDirectory() as tmp:
                root=Path(tmp)
                bins=root/'runtime/writer/env/bin'
                bins.mkdir(parents=True)
                script=root/'scripts/writer/night.sh'
                script.parent.mkdir(parents=True)
                shutil.copyfile(Path(__file__).with_name('night.sh'),script)
                station={'llmModel':'qwen/qwen4-35b-a3b','hostedUntil':9999999999999 if ready else 0}
                mocks={
                    'systemctl':'if [ "$2" != is-active ]; then echo "$2 $3" >> actions; fi',
                    'curl':"echo '"+json.dumps({'station':station})+"'",
                    'sha256sum':'exit 0','df':'echo 99999999999',
                    'python':"""if [ "$1" = -c ]; then exec /usr/bin/python3 "$@"; fi
if [ "$4" = freeze ]; then exit 0; fi
echo train-$CUDA_VISIBLE_DEVICES >> actions
exit "$TRAIN" """}
                for name,body in mocks.items():
                    path=bins/name
                    path.write_text('#!/bin/bash\n'+body+'\n')
                    path.chmod(0o700)
                env=dict(os.environ,WRITER_GPU='1',TRAIN=str(fail))
                result=subprocess.run(['bash',script,'run'],env=env)
                subprocess.run(['bash',script,'restore'],env=env,check=True)
                log=root/'runtime/writer/actions'
                self.assertEqual(log.read_text().splitlines() if log.exists() else [],[
                    'stop bee-llama-watchdog.service','stop local-llm.service','train-1',
                    'start local-llm.service','start bee-llama-watchdog.service'] if ready else [])
                self.assertEqual(result.returncode==0,ready and not fail)
