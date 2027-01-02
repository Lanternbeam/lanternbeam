// Written by scripts/printers.py. size: of the pictures. left, right: how far the print head may go, as a part of their width and height. tube: where it leaves the head and where it is held. bed: it has a heatbed light.
export const MOTION = {
  "a1": {"size": [451, 488], "left": [-0.1867, -0.0092], "right": [0.2592, 0.0127], "tube": [0.4246, 0.2056, 0.8549, 0.2532]},
  "a1mini": {"size": [405, 486], "left": [-0.0963, -0.0044], "right": [0.2851, 0.013], "tube": [0.3177, 0.2171, 0.8177, 0.2695]},
  "a2l": {"size": [466, 465], "left": [-0.2079, -0.0112], "right": [0.2846, 0.0153], "tube": [0.4605, 0.2153, 0.8809, 0.2601]},
  "h2c": {"size": [524, 571], "left": [-0.3055, -0.012], "right": [0.0, 0.0], "bed": true},
  "h2d": {"size": [524, 571], "left": [-0.3055, -0.012], "right": [0.0, 0.0], "bed": true},
  "h2dpro": {"size": [524, 571], "left": [-0.3055, -0.012], "right": [0.0, 0.0], "bed": true},
  "h2s": {"size": [524, 571], "left": [-0.3055, -0.012], "right": [0.0, 0.0], "bed": true},
  "h3c": {"size": [561, 571], "left": [-0.2983, -0.0146], "right": [0.0, 0.0], "bed": true},
  "p1p": {"size": [558, 564], "left": [-0.2627, -0.0104], "right": [0.0, 0.0]},
  "p1s": {"size": [558, 567], "left": [-0.2627, -0.0103], "right": [0.0, 0.0]},
  "p2s": {"size": [544, 566], "left": [-0.2576, -0.0099], "right": [0.0, 0.0]},
  "p3c": {"size": [550, 576], "left": [-0.2449, -0.0116], "right": [0.0, 0.0]},
  "x1": {"size": [558, 567], "left": [-0.2625, -0.0109], "right": [0.0, 0.0]},
  "x1c": {"size": [558, 567], "left": [-0.2625, -0.0109], "right": [0.0, 0.0]},
  "x1e": {"size": [558, 567], "left": [-0.2625, -0.0109], "right": [0.0, 0.0]},
  "x2d": {"size": [544, 566], "left": [-0.2576, -0.0099], "right": [0.0, 0.0]}
}
