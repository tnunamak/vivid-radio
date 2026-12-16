"""Reserve time to save the adapter and restore recording, including after a late start."""
import math


def stop_reason(now,deadline,free_bytes,durations):
    if not all(math.isfinite(t) and t>0 for t in [now,deadline,*durations]) or type(free_bytes)!=int:
        raise ValueError('Invalid budget')
    if free_bytes < 12*2**30:
        return 'disk'
    if deadline-now <= 180+2*max(durations[-16:],default=60):
        return 'time'
    return None


def save_step(step,total):
    return step in (16,32,64,total) or step%256==0
