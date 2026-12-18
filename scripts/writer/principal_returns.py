"""A layout can have the right group count and still repeat the opening inside a verse."""
from principal_check import groups, tokens


def occurrences(text):
    parts=groups(text)
    if not parts:
        return []
    hook=tokens(parts[0])
    words=tokens(text)
    return [i for i in range(len(words)-len(hook)+1) if words[i:i+len(hook)]==hook] if hook else []


if __name__=='__main__':
    import json,sys
    for line in open(sys.argv[1]):
        r=json.loads(line)
        p=groups(r['text'])
        print(r['job']['case'],r['job']['arm'],[len(s.splitlines()) for s in p],len(occurrences(r['text'])))
