export type ActiveTab = 'rotation' | 'homogeneous' | 'pipeline' | 'skeleton';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface BoneJoint {
  id: string;
  name: string;
  parentId: string | null;
  length: number;
  baseAngle: number; // base rotation angle
  angle: number;     // current local relative angle (degrees)
  weight: number;    // skin binding weight
  x?: number;        // calculated world position (X)
  y?: number;        // calculated world position (Y)
  z?: number;        // calculated world position (Z)
}

export interface AnimationKeyframe {
  frame: number;
  boneAngles: Record<string, number>; // jointId -> angle
}

export interface WorkspaceState {
  activeTab: ActiveTab;
  // Rotation Module
  eulerX: number;
  eulerY: number;
  eulerZ: number;
  rotationOrder: 'XYZ' | 'YXZ' | 'ZXY' | 'ZYX';
  lockMode: boolean; // Gimbal Lock mode helper (force pitch = 90)
  
  // Homogeneous Module
  coordSpace: '2D' | '3D_Cartesian' | '4D_Homogeneous' | 'Projective';
  tx: number;
  ty: number;
  tz: number;
  tw: number; // w-component
  affineSkew: number;
  
  // Pipeline Module
  cameraX: number;
  cameraY: number;
  cameraZ: number;
  fov: number;
  near: number;
  far: number;
  modelScale: number;
  modelRotY: number;

  // Skeleton Animation Module
  bones: BoneJoint[];
  currentFrame: number;
  isPlaying: boolean;
  keyframes: AnimationKeyframe[];
}
