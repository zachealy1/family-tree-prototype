// The file preview loads the same model using a classic script.
import './model.js';
export const { buildArchive } = globalThis.ArchiveModel;
export const datasets = ['people', 'places', 'artefacts', 'layout'];

export async function loadArchive() {
  const inputs = await Promise.all(datasets.map(async name => {
    const path = `data/${name}.json`;
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Cannot load ${path} (${response.status}).`);
    try {
      return await response.json();
    } catch {
      throw new Error(`Check the JSON syntax in ${path}.`);
    }
  }));
  return buildArchive(...inputs);
}
