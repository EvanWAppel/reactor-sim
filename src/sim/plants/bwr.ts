// Placeholder until this plant is ported from v1 (T-V02). The registry skips unported plants.
import type { Plant } from '../types';

const plant: Plant & { ported: false } = { ported: false } as Plant & { ported: false };
export default plant;
