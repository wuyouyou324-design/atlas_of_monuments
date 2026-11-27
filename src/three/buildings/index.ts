import { MonumentId } from '../../data/monuments';
import { TextureBundle } from '../textures';
import { buildColosseum } from './colosseum';
import { buildEiffelTower } from './eiffelTower';
import { buildHoryujiPagoda } from './horyujiPagoda';
import { buildParthenon } from './parthenon';
import { MonumentBuildResult } from './shared';
import { buildSydneyOperaHouse } from './sydneyOperaHouse';
import { buildTajMahal } from './tajMahal';

export type { MonumentBuildResult };
export { disposeObject3DTree } from './shared';

export function buildMonumentModel(
  id: MonumentId,
  textures: TextureBundle,
): MonumentBuildResult {
  switch (id) {
    case 'eiffel-tower':
      return buildEiffelTower(textures);
    case 'taj-mahal':
      return buildTajMahal(textures);
    case 'colosseum':
      return buildColosseum(textures);
    case 'parthenon':
      return buildParthenon(textures);
    case 'sydney-opera-house':
      return buildSydneyOperaHouse(textures);
    case 'horyuji-pagoda':
      return buildHoryujiPagoda(textures);
  }
}
