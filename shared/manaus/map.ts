import {
  backroads, beaches, bridge, coast, forest, islands, janauari, land, line, project, rivers, runway, solimoes,
} from './geodata.ts'
import type { Experience, Link, Place, Point, Sector } from './model'
import { routeFinder } from './routes.ts'

export { backroads, beaches, bridge, coast, forest, islands, land, rivers, runway, solimoes }

// Os locais usam as mesmas coordenadas geográficas da malha (ver geografia.txt).
// No Centro, separamos as fachadas e deixamos a Feira visível atrás do Mercado.
type Stop = {
  point?: Point
  landmark?: string
  port?: boolean
  experiences?: Experience[]
  business?: [Sector, number]
}
function place(id: number, key: string, name: string, district: string, east: number, south: number, stop: Stop = {}): Place {
  const { business, experiences = [], point = project(east, south), ...details } = stop
  return {
    id, key, name, district, ...point, experiences, ...details,
    lat: -(30000 + south) / 10000, lon: (east - 600000) / 10000,
    ...(business ? { sector: business[0], price: business[1] } : { protected: true }),
  }
}

export const places: Place[] = [
  place(0, 'largo', 'Largo de São Sebastião', 'Centro', -231, 1304, {
    landmark: 'largo', point: { x: 1, z: 25.3 },
  }),
  place(1, 'feira', 'Banca da Feira da Eduardo Ribeiro', 'Centro', -248, 1334, {
    landmark: 'feira', point: { x: -5.6, z: 25.04 }, experiences: ['feira'], business: ['comércio', 220],
  }),
  place(2, 'teatro', 'Teatro Amazonas', 'Centro', -234, 1303, {
    landmark: 'teatro', point: { x: -2.02, z: 19.7 }, experiences: ['teatro'],
  }),
  place(3, 'porto', 'Porto de Manaus', 'Centro', -272, 1386, { landmark: 'porto', port: true, experiences: ['orla'] }),
  place(4, 'mercado', 'Mercado Adolpho Lisboa', 'Centro', -236, 1400, { landmark: 'mercado', experiences: ['feira'] }),
  place(5, 'ponta-negra', 'Orla da Ponta Negra', 'Ponta Negra', -1017, 638, {
    landmark: 'ponta-negra', port: true, experiences: ['orla'],
  }),
  place(6, 'ponte', 'Ponte Rio Negro', 'Compensa', -694, 1066, { landmark: 'ponte', experiences: ['orla'] }),
  place(7, 'arena', 'Arena da Amazônia', 'Flores', -280, 833, { landmark: 'arena', experiences: ['arena'] }),
  place(8, 'aeroporto', 'Aeroporto Eduardo Gomes', 'Tarumã', -475, 312, { landmark: 'aeroporto' }),
  place(9, 'musa', 'MUSA · Jardim Botânico de Manaus', 'Cidade de Deus', 602, 72, {
    landmark: 'musa', experiences: ['pesquisa'],
  }),
  place(10, 'ducke', 'Reserva Adolpho Ducke', 'Reserva Ducke', 675, -388, {
    landmark: 'ducke', experiences: ['pesquisa'],
  }),
  place(11, 'encontro', 'Encontro das Águas', 'Rio Amazonas', 1073, 1189, {
    landmark: 'encontro', port: true, experiences: ['encontro'],
  }),
  place(12, 'igapo', 'Igapó do Janauari', 'Iranduba', ...janauari.stop, {
    landmark: 'igapo', port: true, experiences: ['igapó'],
  }),
  place(13, 'botos', 'Observação de botos', 'Rio Negro', -976, 1325, {
    landmark: 'botos', port: true, experiences: ['botos'],
  }),
  place(14, 'sao-raimundo', 'Travessia de São Raimundo', 'São Raimundo', -441, 1249, {
    port: true, business: ['transporte', 320],
  }),
  place(15, 'compensa', 'Vila da Compensa', 'Compensa', -537, 1052, {
    landmark: 'residencial', business: ['moradia', 280],
  }),
  place(16, 'shopping-ponta-negra', 'Loja no Shopping Ponta Negra', 'Ponta Negra', -724, 846, {
    landmark: 'shopping', business: ['comércio', 310],
  }),
  place(17, 'marina', 'Passeios da Marina do Davi', 'Ponta Negra', -1090, 528, {
    port: true, business: ['turismo', 400],
  }),
  place(18, 'taruma', 'Pousada do Tarumã', 'Tarumã', -696, 389, {
    landmark: 'hotel', business: ['hotelaria', 480],
  }),
  place(19, 'carga', 'Armazém do aeroporto', 'Tarumã', -319, 332, {
    landmark: 'industria', business: ['logística', 520],
  }),
  place(20, 'rodoviaria', 'Vans da Rodoviária', 'Flores', -255, 746, { business: ['transporte', 440] }),
  place(21, 'amazonas-shopping', 'Loja no Amazonas Shopping', 'Parque Dez de Novembro', -227, 944, {
    landmark: 'shopping', business: ['comércio', 300],
  }),
  place(22, 'sao-geraldo', 'Café de São Geraldo', 'São Geraldo', -267, 1075, { business: ['comércio', 240] }),
  place(23, 'vieiralves', 'Hotel Vieiralves', 'Nossa Senhora das Graças', -223, 1035, {
    landmark: 'hotel', point: { x: 2.28, z: 3.25 }, business: ['hotelaria', 520],
  }),
  place(24, 'hotel-centro', 'Pousada do Centro', 'Centro', -179, 1273, {
    landmark: 'hotel', business: ['hotelaria', 380],
  }),
  place(25, 'terminal-1', 'Táxis do Terminal 1', 'Centro', -266, 1223, { business: ['transporte', 300] }),
  place(26, 'panair', 'Fretes da Panair', 'Educandos', -99, 1458, {
    port: true, experiences: ['feira'], business: ['transporte', 350],
  }),
  place(27, 'cachoeirinha', 'Agência da Cachoeirinha', 'Cachoeirinha', -54, 1253, { business: ['turismo', 340] }),
  place(28, 'manauara', 'Loja no Manauara Shopping', 'Adrianópolis', -117, 1040, {
    landmark: 'shopping', business: ['comércio', 320],
  }),
  place(29, 'distrito', 'Galpão do Distrito', 'Distrito Industrial I', 399, 1222, {
    landmark: 'industria', business: ['logística', 540],
  }),
  place(30, 'ceasa', 'Cargas da Ceasa', 'Vila Buriti', 613, 1353, {
    port: true, landmark: 'industria', business: ['logística', 460],
  }),
  place(31, 'bosque', 'Bosque da Ciência', 'Aleixo', 123, 974, { experiences: ['pesquisa'] }),
  place(32, 'parque-dez', 'Residencial Parque Dez', 'Parque Dez de Novembro', -132, 799, {
    landmark: 'residencial', business: ['moradia', 400],
  }),
  place(33, 'torres', 'Residencial das Torres', 'Parque Dez de Novembro', 104, 661, {
    landmark: 'residencial', business: ['moradia', 380],
  }),
  place(34, 'flores', 'Vila de Flores', 'Flores', -40, 568, {
    landmark: 'residencial', business: ['moradia', 360],
  }),
  place(35, 'nova-cidade', 'Conjunto Nova Cidade', 'Nova Cidade', 236, 27, {
    landmark: 'residencial', business: ['moradia', 300],
  }),
  place(36, 'cidade-nova', 'Vans da Cidade Nova', 'Cidade Nova', 74, 299, { business: ['transporte', 360] }),
  place(37, 'sao-jose', 'Loja do São José', 'São José Operário', 427, 757, {
    landmark: 'shopping', business: ['comércio', 260],
  }),
  place(38, 'cidade-de-deus', 'Guias da Cidade de Deus', 'Cidade de Deus', 496, 187, { business: ['turismo', 370] }),
  place(39, 'dom-pedro', 'Casas do Dom Pedro', 'Dom Pedro I', -431, 877, {
    landmark: 'residencial', business: ['moradia', 370],
  }),
  place(40, 'lua', 'Praia da Lua', 'Tarumã-Açu', -1374, 306, { port: true, experiences: ['orla'] }),
  place(41, 'catalao', 'Flutuantes do Catalão', 'Iranduba', 845, 1473, { port: true, experiences: ['botos'] }),
  place(42, 'mirante', 'Guias do Mirante do Encontro', 'Colônia Antônio Aleixo', 870, 1176, {
    experiences: ['encontro'], business: ['turismo', 440],
  }),
  place(43, 'japiim', 'Distribuidora do Japiim', 'Japiim', 128, 1132, {
    landmark: 'industria', business: ['logística', 380],
  }),
  place(44, 'alvorada', 'Vila da Alvorada', 'Alvorada', -491, 759, {
    landmark: 'residencial', business: ['moradia', 310],
  }),
  place(45, 'camapua', 'Galeria da Camapuã', 'Novo Aleixo', 334, 361, { business: ['comércio', 280] }),
]

function street(a: number, b: number, name: string, cost: number, via?: Point[]): Link {
  return { a, b, name, cost, via, mode: 'rua', fare: 0 }
}

function boat(a: number, b: number, name: string, cost: number, fare: number, via: Point[], floodOnly = false): Link {
  return { a, b, name, cost, via, mode: 'barco', fare, floodOnly }
}

// Os desvios de pedestres contornam as miniaturas no plano x, z da cena.
// Os outros trechos usam line, que projeta as coordenadas geográficas.
function detour(...points: [number, number][]): Point[] {
  return points.map(([x, z]) => ({ x, z }))
}

export const links: Link[] = [
  // Centro e orla de Educandos.
  street(0, 1, 'Rua José Clemente', 1),
  street(0, 2, 'Largo de São Sebastião', 1, detour([-0.91, 24.16], [-0.96, 22], [-0.4, 19.86])),
  street(0, 4, 'Rua dos Barés', 2, detour(
    [1.08, 28], [2.49, 32.44], [2.64, 35.03], [1.62, 36.33], [-1.75, 36.59],
  )),
  street(0, 24, 'Avenida Getúlio Vargas', 1, line([-206, 1302])),
  street(1, 3, 'Avenida Eduardo Ribeiro', 1, detour([-8.85, 28.7], [-8.92, 32.44], [-9.28, 33.57])),
  street(1, 25, 'Avenida Epaminondas', 1, line([-266, 1292])),
  street(2, 25, 'Rua Ramos Ferreira', 1),
  street(3, 4, 'Rua dos Barés', 1, detour([-10.19, 36.74], [-8.07, 37.25], [-4.02, 36.84], [-3.1, 36.84])),
  street(4, 26, 'Avenida Lourenço da Silva Braga', 2, line([-183, 1405], [-149, 1370], [-96, 1361])),
  street(24, 27, 'Avenida Sete de Setembro', 1, line([-152, 1347], [-81, 1346])),
  street(27, 26, 'Avenida Leopoldo Peres', 2, line([-71, 1298], [-82, 1348], [-83, 1416])),
  street(27, 43, 'Avenida Tefé', 2, line([99, 1253])),
  street(27, 28, 'Avenida Paraíba', 2, line([-71, 1165], [-102, 1080])),

  // Corredores sul–norte e transversais. A rodoviária reúne as duas avenidas.
  street(25, 22, 'Avenida Constantino Nery', 2, line([-267, 1160])),
  street(22, 7, 'Avenida Constantino Nery', 2, line([-267, 931], [-266, 855])),
  street(7, 20, 'Avenida Constantino Nery', 1, line([-265, 741])),
  street(2, 23, 'Rua Ferreira Pena e Boulevard Álvaro Maia', 2, detour([-5.18, 19.59], [-6.48, 11.3], [-2.57, 10])),
  street(23, 21, 'Avenida Djalma Batista', 1, line([-242, 1008])),
  street(21, 20, 'Avenida Djalma Batista', 2, line([-241, 926], [-245, 766])),
  street(22, 23, 'Avenida João Valério', 1),
  street(7, 21, 'Avenida Darcy Vargas', 1, line([-266, 931])),
  street(21, 32, 'Avenida Mário Ypiranga', 2, line([-186, 911], [-158, 901])),
  street(23, 28, 'Rua Pará', 1),
  street(28, 32, 'Avenida Mário Ypiranga', 2, line([-136, 932])),
  street(28, 31, 'Avenida André Araújo', 2, line([-53, 1046], [13, 1040], [88, 967])),
  street(32, 31, 'Avenida Ephigênio Salles', 2, line([-94, 896], [-14, 842], [108, 930])),

  // Entre a ponte, a Ponta Negra e o aeroporto.
  street(25, 14, 'Avenida Presidente Dutra', 2, line([-323, 1223], [-385, 1210])),
  street(14, 15, 'Avenida Compensa', 2, line([-438, 1203], [-507, 1103])),
  street(15, 6, 'Avenida Coronel Cyrilo Neves', 1, line([-589, 938], [-640, 996])),
  street(6, 16, 'Acesso à Ponte Rio Negro', 2, line([-655, 954], [-685, 861])),
  street(15, 22, 'Avenida Brasil', 2, line([-514, 1100], [-410, 1136], [-339, 1134])),
  street(15, 39, 'Avenida São Jorge', 2, line([-493, 968], [-434, 967])),
  street(39, 7, 'Avenida Pedro Teixeira', 2, line([-339, 858])),
  street(39, 16, 'Avenida Coronel Teixeira', 2, line([-517, 936], [-617, 889], [-639, 854])),
  street(39, 44, 'Avenida Dom Pedro I', 1),
  street(44, 20, 'Avenida Desembargador João Machado', 2, detour(
    [-22.8, -12.74], [-22.69, -17.78], [-12.05, -17.88], [-9.63, -15.5],
  )),
  street(44, 16, 'Rua Professor Abílio Alencar', 2, line([-575, 787])),
  street(16, 5, 'Avenida Coronel Teixeira', 2, line([-793, 767], [-853, 770], [-944, 685])),
  street(5, 17, 'Acesso à Marina do Davi', 1, line([-1090, 594])),
  street(5, 18, 'Avenida do Turismo', 2, detour([-47.32, -16.8], [-46.38, -18.23], [-46, -19.63], [-37.75, -24.58])),
  street(18, 8, 'Avenida do Turismo', 2, detour([-33.83, -32.72], [-29.25, -32.17])),
  street(8, 19, 'Avenida Santos Dumont', 1, line([-385, 285], [-356, 298])),
  street(19, 20, 'Avenida Torquato Tapajós', 3, line([-240, 374], [-261, 723])),
  street(19, 36, 'Avenida Max Teixeira', 3, line([-221, 465], [-158, 454], [-26, 370], [58, 351])),

  // Zona Norte, via das Torres e entrada do Jardim Botânico. A visita à
  // reserva é uma trilha a partir do MUSA, sem lote ou avenida na floresta.
  street(20, 34, 'Avenida Professor Nilton Lins', 3, line([-162, 711], [-155, 678], [-66, 640])),
  street(32, 34, 'Rua Visconde de Porto Seguro', 2, line([-91, 685], [-66, 631])),
  street(34, 36, 'Acesso à Cidade Nova', 2, line([-26, 370])),
  street(34, 33, 'Avenida Professor Nilton Lins', 1, line([-65, 603], [117, 605])),
  street(31, 33, 'Avenida das Torres', 2, line([115, 861], [79, 743])),
  street(33, 45, 'Avenida das Torres', 2, line([142, 556], [150, 411], [167, 381])),
  street(36, 45, 'Avenida Noel Nutels', 2, line([150, 308], [274, 299])),
  street(36, 35, 'Avenida das Flores', 2, line([147, 256], [155, 40])),
  street(35, 38, 'Avenida Margarita', 2, line([290, 102], [352, 128])),
  street(45, 38, 'Avenida Camapuã', 2, line([391, 276])),
  street(38, 9, 'Avenida Margarita', 1, line([540, 104])),
  street(9, 10, 'Trilha de pesquisa da Ducke', 2, line([575, -98], [654, -215])),

  // Zona Leste, Distrito Industrial e Porto da Ceasa.
  street(45, 37, 'Avenida Autaz Mirim', 3, line([443, 362], [522, 566], [440, 771])),
  street(37, 33, 'Avenida Nathan Xavier', 2, line([385, 615], [277, 621])),
  street(37, 31, 'Avenida Cosme Ferreira', 2, line([284, 740], [258, 789])),
  street(31, 43, 'Avenida General Rodrigo Otávio', 1, line([166, 1001], [199, 1076])),
  street(43, 29, 'Avenida Buriti', 2, line([205, 1212])),
  street(37, 29, 'Avenida Autaz Mirim', 3, detour(
    [37.26, -4.84], [37.95, 0.8], [33.96, 6.38], [35.92, 13.9], [34.9, 16.28],
  )),
  street(29, 30, 'Avenida Ministro Mário Andreazza', 2, line([518, 1229])),
  street(30, 42, 'Estrada do Aleixo', 2, line([555, 1279], [605, 1197], [739, 1102])),
  street(37, 42, 'Avenida Cosme Ferreira', 3, line([590, 696], [639, 787], [735, 889], [868, 1017])),

  // Cada parada exclusivamente fluvial tem uma saída permanente e gratuita.
  boat(17, 40, 'Travessia da Praia da Lua', 2, 0, line([-1103, 489], [-1140, 460], [-1242, 457])),
  boat(5, 13, 'Passeio pelo Rio Negro', 2, 20, line([-1120, 727], [-1124, 1009])),
  boat(13, 14, 'Canal de São Raimundo', 2, 0, line([-875, 1160], [-795, 1179], [-678, 1234], [-531, 1315])),
  boat(14, 3, 'Orla do Centro', 2, 15, line([-449, 1342], [-363, 1407])),
  boat(3, 12, 'Canal do Janauari', 2, 0, [...line([-377, 1461]), ...janauari.west]),
  boat(3, 26, 'Travessia de Educandos', 1, 15, line([-232, 1479], [-158, 1511])),
  boat(3, 41, 'Expresso do Catalão', 3, 25, line([-179, 1544], [225, 1692], [623, 1621])),
  boat(26, 30, 'Linha da Ceasa', 2, 15, line([-77, 1546], [225, 1666], [465, 1553])),
  boat(30, 41, 'Travessia do Catalão', 2, 0, line([738, 1401])),
  boat(30, 11, 'Canal do Negro', 2, 0, line([752, 1321], [958, 1200])),
  boat(41, 11, 'Passeio do Encontro', 1, 15, line([982, 1368])),
  boat(12, 41, 'Furo do Janauari', 2, 15, [...janauari.east, ...line([351, 1811], [589, 1635])], true),
  boat(12, 13, 'Ramal do igapó', 2, 20, [
    ...[...janauari.west].reverse(), ...line([-675, 1402], [-765, 1275], [-881, 1258]),
  ], true),
]

export const routes = routeFinder(places.length, links)

// A mesma base do jogo é disponibilizada em /manaus.json durante o build.
export const geography = {
  attribution: '© OpenStreetMap contributors',
  source: 'https://www.openstreetmap.org/copyright',
  license: 'https://opendatacommons.org/licenses/odbl/1-0/',
  notes: '/geografia.txt',
  places, links, backroads, beaches, bridge, coast, forest, islands, land, rivers, runway, solimoes,
}
