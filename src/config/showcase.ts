export const works = [
  {
    title: 'Chainsaw Man',
    genre: 'Ação',
    year: 2022,
    description: 'Denji faz um pacto com Pochita e renasce com o coração de um demônio.',
    total: 12,
  },
  {
    title: 'Jujutsu Kaisen',
    genre: 'Sobrenatural',
    year: 2020,
    description: 'Para salvar os amigos, Yuji engole um objeto amaldiçoado e entra no mundo dos feiticeiros.',
    total: 24,
  },
  {
    title: 'One Piece',
    genre: 'Aventura',
    year: 1999,
    description:
      'Luffy cruza os mares com os Chapéus de Palha em busca do tesouro que fará dele o Rei dos Piratas.',
    total: null,
  },
  {
    title: 'Frieren',
    genre: 'Fantasia',
    year: 2023,
    description:
      'Décadas depois de vencer o Rei Demônio, uma elfa refaz a jornada que viveu ao lado dos amigos.',
    total: 28,
  },
  {
    title: 'Attack on Titan',
    genre: 'Drama',
    year: 2013,
    description: 'Quando os titãs rompem as muralhas, Eren decide lutar pela liberdade da humanidade.',
    total: 25,
  },
  {
    title: 'Vagabond',
    genre: 'Histórico',
    year: 1998,
    description: 'Musashi percorre o Japão em busca do verdadeiro significado da força.',
    total: null,
  },
  {
    title: 'Berserk',
    genre: 'Fantasia',
    year: 1989,
    description: 'Guts, o Espadachim Negro, atravessa um mundo marcado por guerras e criaturas sombrias.',
    total: null,
  },
  {
    title: 'Dandadan',
    genre: 'Sobrenatural',
    year: 2021,
    description: 'Momo e Okarun tentam provar a existência de fantasmas e alienígenas. Os dois têm razão.',
    total: null,
  },
  {
    title: 'Vinland Saga',
    genre: 'Histórico',
    year: 2005,
    description: 'Thorfinn cresce em meio às batalhas dos vikings e busca um lugar onde possa viver em paz.',
    total: null,
  },
]
export const anime = [1, 2, 3, 4]
export const manga = [5, 6, 7, 8]
export function search(query: string) {
  const normalize = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
  return works
    .map((_, i) => i)
    .filter((i) => normalize(works[i].title + ' ' + works[i].genre).includes(normalize(query.trim())))
}
