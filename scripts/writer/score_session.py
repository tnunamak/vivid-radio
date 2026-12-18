"""Compose, inspect and reuse a score through the public gateway. Private files only."""
import argparse
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen

EXT = "com.azizam.workflow"
PREVIEW = "application/vnd.azizam.preview+json"


def render_request(original, preview):
    """Pin composition even when the gateway chose the initial seed."""
    controls = preview['inputs']
    if set(controls) != {'plan', 'abc'} or not all(isinstance(x, str) and x.strip() for x in controls.values()):
        raise ValueError('Missing or empty plan or score. Keep the preview for inspection.')
    extensions = dict(original.get('extensions', {}))
    active = {k: v for k, v in extensions.get(EXT, {}).items()
              if not k.startswith(('plan_', 'abc_')) and k not in ('max_abc_tokens', 'composition_depth')}
    extensions[EXT] = {**active, **controls}
    return dict(original, seed=preview['seed'], duration=preview['duration'], extensions=extensions)


def call(payload, preview=False):
    headers = {'Authorization': 'Bearer ' + os.environ['AZIZAM_API_KEY'], 'Content-Type': 'application/json'}
    if preview:
        headers['Accept'] = PREVIEW
    endpoint = os.environ['AZIZAM_BASE_URL'].rstrip('/') + '/audio/generate'
    with urlopen(Request(endpoint, data=json.dumps(payload).encode(), headers=headers), timeout=1200) as r:
        data = r.read()
        if preview and r.headers.get_content_type() == 'application/json':
            return json.loads(data)
        if not preview and data.startswith(b'fLaC'):
            return data
        raise ValueError('Unexpected gateway response. Check workflow and preview support.')


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['compose', 'record'])
    parser.add_argument('request', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    payload = json.loads(args.request.read_text())
    if args.output.exists():
        parser.error('Use a fresh output path')
    if args.action == 'record':
        audio = call(payload)
        with args.output.open('xb') as out:
            out.write(audio)
        return
    preview = call(payload, True)
    args.output.mkdir()
    for name, value in [('preview', preview), ('record', render_request(payload, preview))]:
        with (args.output / (name + '.json')).open('x') as out:
            json.dump(value, out, indent=2, ensure_ascii=False)


if __name__ == '__main__':
    main()
