import leao from '../assets/leao.png';

// O leão da Castelo Branco em data URL, para entrar nos PDFs montados no navegador (relatório do dia e lista de cobrados).
export async function leaoEmDataUrl() {
  const b = await (await fetch(leao)).blob();
  return await new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = falha; r.readAsDataURL(b); });
}
