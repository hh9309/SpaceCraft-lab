import { BoneJoint } from "./types";

// Matrix 4x4 helper types
export type Matrix4 = number[]; // 16 elements, row-major

export function identity4x4(): Matrix4 {
  return [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1
  ];
}

export function multiply4x4(A: Matrix4, B: Matrix4): Matrix4 {
  const C = new Array(16).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      C[r * 4 + c] =
        A[r * 4 + 0] * B[0 * 4 + c] +
        A[r * 4 + 1] * B[1 * 4 + c] +
        A[r * 4 + 2] * B[2 * 4 + c] +
        A[r * 4 + 3] * B[3 * 4 + c];
    }
  }
  return C;
}

export function translation4x4(tx: number, ty: number, tz: number): Matrix4 {
  return [
    1, 0, 0, tx,
    0, 1, 0, ty,
    0, 0, 1, tz,
    0, 0, 0, 1
  ];
}

export function scale4x4(sx: number, sy: number, sz: number): Matrix4 {
  return [
    sx, 0,  0,  0,
    0,  sy, 0,  0,
    0,  0,  sz, 0,
    0,  0,  0,  1
  ];
}

export function rotationX4x4(angDeg: number): Matrix4 {
  const rad = (angDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [
    1, 0,  0, 0,
    0, c, -s, 0,
    0, s,  c, 0,
    0, 0,  0, 1
  ];
}

export function rotationY4x4(angDeg: number): Matrix4 {
  const rad = (angDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [
    c,  0, s, 0,
    0,  1, 0, 0,
   -s,  0, c, 0,
    0,  0, 0, 1
  ];
}

export function rotationZ4x4(angDeg: number): Matrix4 {
  const rad = (angDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [
   c, -s, 0, 0,
   s,  c, 0, 0,
   0,  0, 1, 0,
   0,  0, 0, 1
  ];
}

// Skew transform for Homogeneous demonstration
export function skewX4x4(skew: number): Matrix4 {
  return [
    1, skew, 0, 0,
    0, 1,    0, 0,
    0, 0,    1, 0,
    0, 0,    0, 1
  ];
}

// Compose rotation according to user order
export function getRotationMatrix(ex: number, ey: number, ez: number, order: 'XYZ' | 'YXZ' | 'ZXY' | 'ZYX'): Matrix4 {
  const Rx = rotationX4x4(ex);
  const Ry = rotationY4x4(ey);
  const Rz = rotationZ4x4(ez);

  // Note: Standard right-to-left multiplication chain depending on the hierarchy.
  // For 'XYZ' order: R = Rz * Ry * Rx
  if (order === 'XYZ') {
    return multiply4x4(Rz, multiply4x4(Ry, Rx));
  } else if (order === 'YXZ') {
    return multiply4x4(Rz, multiply4x4(Rx, Ry));
  } else if (order === 'ZXY') {
    return multiply4x4(Ry, multiply4x4(Rx, Rz));
  } else { // ZYX
    return multiply4x4(Rx, multiply4x4(Ry, Rz));
  }
}

// Convert Euler (degrees) to Quaternion [w, x, y, z] depending on XYZ order
export function eulerToQuaternion(ex: number, ey: number, ez: number): number[] {
  const cx = Math.cos((ex * Math.PI) / 360);
  const sx = Math.sin((ex * Math.PI) / 360);
  const cy = Math.cos((ey * Math.PI) / 360);
  const sy = Math.sin((ey * Math.PI) / 360);
  const cz = Math.cos((ez * Math.PI) / 360);
  const sz = Math.sin((ez * Math.PI) / 360);

  // Standard XYZ quaternion composition
  const w = cx * cy * cz - sx * sy * sz;
  const x = sx * cy * cz + cx * sy * sz;
  const y = cx * sy * cz - sx * cy * sz;
  const z = cx * cy * sz + sx * sy * cz;

  // Normalize
  const len = Math.sqrt(w*w + x*x + y*y + z*z) || 1;
  return [w / len, x / len, y / len, z / len];
}

// Custom 3D vector type
export interface Vector3D {
  x: number;
  y: number;
  z: number;
  w?: number;
}

// Vector matrix multiplication
export function transformPoint(point: Vector3D, matrix: Matrix4): Vector3D {
  const px = point.x;
  const py = point.y;
  const pz = point.z;
  const pw = point.w !== undefined ? point.w : 1;

  const rx = matrix[0] * px + matrix[1] * py + matrix[2] * pz + matrix[3] * pw;
  const ry = matrix[4] * px + matrix[5] * py + matrix[6] * pz + matrix[7] * pw;
  const rz = matrix[8] * px + matrix[9] * py + matrix[10] * pz + matrix[11] * pw;
  const rw = matrix[12] * px + matrix[13] * py + matrix[14] * pz + matrix[15] * pw;

  return { x: rx, y: ry, z: rz, w: rw };
}

// Camera View Matrix: Look At origin, with camera position
export function createViewMatrix(cx: number, cy: number, cz: number): Matrix4 {
  // Let's build a clean look-at matrix looking at (0,0,0) from (cx, cy, cz)
  // Eye vector
  const eyex = cx;
  const eyey = cy;
  const eyez = cz;

  // Target vector: (0, 0, 0)
  const tarx = 0;
  const tary = 0;
  const tarz = 0;

  // Forward vector (eye - target) normalized
  let fx = eyex - tarx;
  let fy = eyey - tary;
  let fz = eyez - tarz;
  let lenF = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
  fx /= lenF;
  fy /= lenF;
  fz /= lenF;

  // Up vector (0, 1, 0)
  const upx = 0;
  const upy = 1;
  const upz = 0;

  // S = Up x F (Right vector orthogonal to both)
  let sx = upy * fz - upz * fy;
  let sy = upz * fx - upx * fz;
  let sz = upx * fy - upy * fx;
  const lenS = Math.sqrt(sx * sx + sy * sy + sz * sz);
  if (lenS > 0.0001) {
    sx /= lenS;
    sy /= lenS;
    sz /= lenS;
  }

  // Recompute actual Up: U = F x S
  const ux = fy * sz - fz * sy;
  const uy = fz * sx - fx * sz;
  const uz = fx * sy - fy * sx;

  // View Matrix formulation: R * T
  const R = [
    sx, sy, sz, 0,
    ux, uy, uz, 0,
    fx, fy, fz, 0,
    0,   0,  0, 1
  ];

  const T = translation4x4(-eyex, -eyey, -eyez);
  return multiply4x4(R, T);
}

// Projection Matrix: Perspective Projection
export function createPerspectiveMatrix(fovDeg: number, aspect: number, near: number, far: number): Matrix4 {
  const fovRad = (fovDeg * Math.PI) / 180;
  const f = 1.0 / Math.tan(fovRad / 2);
  const rangeInv = 1.0 / (near - far);

  return [
    f / aspect, 0, 0,                          0,
    0,          f, 0,                          0,
    0,          0, (far + near) * rangeInv,    2 * far * near * rangeInv,
    0,          0, -1,                         0
  ];
}

// Simple Spacecraft/Prism Mesh for real-time graphics projection
export interface Face {
  indices: number[];
  color: string;
}

export interface Mesh {
  vertices: Vector3D[];
  faces: Face[];
}

export function createInteractiveShipMesh(): Mesh {
  return {
    vertices: [
      { x: 0, y: 1.2, z: 0 },    // 0: Nose cone (top)
      { x: -0.6, y: -0.4, z: 0.5 },  // 1: Left-front bottom
      { x: 0.6, y: -0.4, z: 0.5 },   // 2: Right-front bottom
      { x: 0.6, y: -0.4, z: -0.5 },  // 3: Right-back bottom
      { x: -0.6, y: -0.4, z: -0.5 }, // 4: Left-back bottom
      { x: 0, y: 0.4, z: -1.2 },   // 5: Fin tip (wing tail)
    ],
    faces: [
      { indices: [0, 2, 1], color: "rgba(59, 130, 246, 0.5)" }, // Nose-front
      { indices: [0, 3, 2], color: "rgba(16, 185, 129, 0.5)" }, // Nose-right
      { indices: [0, 4, 3], color: "rgba(245, 158, 11, 0.5)" }, // Nose-back
      { indices: [0, 1, 4], color: "rgba(139, 92, 246, 0.5)" }, // Nose-left
      { indices: [1, 2, 3, 4], color: "rgba(100, 116, 139, 0.4)" }, // Bottom plane
      { indices: [4, 5, 3], color: "rgba(239, 68, 68, 0.5)" }  // Tail rocket fin
    ]
  };
}

export function createCubeMesh(): Mesh {
  return {
    vertices: [
      { x: -0.6, y: -0.6, z: -0.6 }, // 0
      { x:  0.6, y: -0.6, z: -0.6 }, // 1
      { x:  0.6, y:  0.6, z: -0.6 }, // 2
      { x: -0.6, y:  0.6, z: -0.6 }, // 3
      { x: -0.6, y: -0.6, z:  0.6 }, // 4
      { x:  0.6, y: -0.6, z:  0.6 }, // 5
      { x:  0.6, y:  0.6, z:  0.6 }, // 6
      { x: -0.6, y:  0.6, z:  0.6 }, // 7
    ],
    faces: [
      { indices: [0, 1, 2, 3], color: "rgba(59, 130, 246, 0.4)" }, // Front
      { indices: [5, 4, 7, 6], color: "rgba(16, 185, 129, 0.4)" }, // Back
      { indices: [4, 0, 3, 7], color: "rgba(245, 158, 11, 0.4)" }, // Left
      { indices: [1, 5, 6, 2], color: "rgba(139, 92, 246, 0.4)" }, // Right
      { indices: [3, 2, 6, 7], color: "rgba(239, 68, 68, 0.4)" },  // Top
      { indices: [4, 5, 1, 0], color: "rgba(100, 116, 139, 0.4)" }  // Bottom
    ]
  };
}

// Forward kinematics (FK) skeleton math solver
export function solveSkeletonFK(bones: BoneJoint[]): BoneJoint[] {
  const result: BoneJoint[] = bones.map(b => ({ ...b }));

  const solveNodeRecursive = (id: string, parentX: number, parentY: number, parentZ: number, accumulatedAngleRad: number) => {
    const node = result.find(b => b.id === id);
    if (!node) return;

    // Relative local angle with respect to base structural alignment
    const localAngleRad = (node.angle * Math.PI) / 180;
    const currentAngleRad = accumulatedAngleRad + localAngleRad;

    // Calculate this node's end position based on bone length & accumulated trigonometry direction
    // For 2D-viewable representation in side projection: X and Y directions
    const endX = parentX + Math.sin(currentAngleRad) * node.length;
    const endY = parentY + Math.cos(currentAngleRad) * node.length;
    const endZ = parentZ; // 3D extension for depths if helpful

    node.x = endX;
    node.y = endY;
    node.z = endZ;

    // Solve children next
    const children = result.filter(b => b.parentId === id);
    children.forEach(child => {
      solveNodeRecursive(child.id, endX, endY, endZ, currentAngleRad);
    });
  };

  // Find root node (parentId is null)
  const rootNodes = result.filter(b => b.parentId === null);
  rootNodes.forEach(root => {
    solveNodeRecursive(root.id, 0, -100, 0, 0); // start at coordinates (0, -100)
  });

  return result;
}
