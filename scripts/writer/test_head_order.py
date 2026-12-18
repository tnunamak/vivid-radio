import unittest
import numpy as np
from audition_adapter import tile_qkv, tile_values


class HeadOrder(unittest.TestCase):
    def test_grouped_updates_follow_the_file_heads(self):
        values = np.arange(4096*3).reshape(4096,3)
        reference = np.vstack([values[h*128:(h+1)*128] for h in
                               list(range(0,32,2)) + list(range(1,32,2))])
        self.assertFalse(np.array_equal(values,reference))
        np.testing.assert_array_equal(tile_values(values),reference)
        qkv = np.vstack([-values,values])
        np.testing.assert_array_equal(tile_qkv(qkv), np.vstack([-values,reference]))
        np.testing.assert_array_equal(tile_values(values).T @ reference, values.T @ values)

    def test_other_architectures_fail_closed(self):
        with self.assertRaises(ValueError):
            tile_values(np.zeros((2048,16)))
        with self.assertRaises(ValueError):
            tile_qkv(np.zeros((4096,16)))
