// Geometria adaptada de © OpenStreetMap contributors (ODbL 1.0).
// Recorte, fontes e simplificações descritos em public/geografia.txt.
import type { Point } from './model'

// Deslocamentos em 1/10.000° a partir de 60° O e 3° S, positivos a leste e sul.
// Cada eixo cresce por trechos. A ampliação do Centro vale também para as vias
// e para as margens, preservando a continuidade na transição para os bairros.
type Pair = [number, number]
const longitude: Pair[] = [
  [-2200, -94], [-1000, -49], [-600, -31], [-400, -22], [-300, -15],
  [-268, -10], [-243, -4.5], [-223, 1], [-170, 6], [-50, 14],
  [400, 33], [1000, 56], [2100, 94],
]
const latitude: Pair[] = [
  [-1000, -86], [0, -46], [800, -10], [1100, 8], [1250, 18],
  [1290, 22], [1400, 36], [1540, 43], [2200, 60], [3100, 90],
]

function scale(degrees: number, knots: Pair[]) {
  for (let i = 1; i < knots.length; i++) {
    const [high, end] = knots[i]
    if (degrees <= high) {
      const [low, start] = knots[i - 1]
      return Math.round((start + (degrees - low) * (end - start) / (high - low)) * 100) / 100
    }
  }
  throw new RangeError('Coordenada fora do recorte de Manaus')
}

export function project(east: number, south: number): Point {
  return { x: scale(east, longitude), z: scale(south, latitude) }
}

export function line(...points: Pair[]): Point[] {
  return points.map(([east, south]) => project(east, south))
}

// Orla do Tarumã ao Aleixo, seguindo a margem esquerda do Negro e do Amazonas.
export const coast = line(
  [-2200, -610], [-2054, -305], [-2008, -276], [-2011, -183], [-1928, -96],
  [-1879, 31], [-1807, 21], [-1766, 166], [-1657, 250], [-1373, 317],
  [-1270, 377], [-1198, 409], [-1155, 404], [-1102, 447], [-1087, 456],
  [-1092, 480], [-1079, 467], [-1082, 508], [-1048, 517], [-1072, 531],
  [-1091, 529], [-1112, 493], [-1143, 492], [-1155, 537], [-1132, 577],
  [-1112, 587], [-1105, 613], [-1078, 647], [-1045, 646], [-993, 660],
  [-946, 695], [-906, 733], [-887, 770], [-897, 812], [-864, 828], [-839, 829],
  [-798, 866], [-787, 922], [-742, 985], [-706, 1060], [-703, 1082],
  [-687, 1109], [-650, 1119], [-616, 1124], [-597, 1157], [-547, 1183],
  [-512, 1194], [-445, 1233], [-429, 1269], [-395, 1300], [-320, 1312],
  [-317, 1328], [-300, 1345], [-305, 1357], [-269, 1370], [-239, 1408],
  [-183, 1433], [-131, 1444], [-99, 1468], [6, 1533], [32, 1544], [122, 1585],
  [145, 1588], [223, 1621], [199, 1584], [249, 1521], [229, 1473], [275, 1445],
  [254, 1549], [368, 1483], [395, 1476], [398, 1507], [425, 1497], [436, 1434],
  [435, 1494], [480, 1492], [613, 1353], [602, 1317], [615, 1282], [665, 1249],
  [710, 1231], [858, 1179], [919, 1172], [987, 1129], [1329, 902], [1416, 797],
  [1641, 653], [2002, 503], [2100, 492],
)
export const land = [...coast, ...line([2100, -1000], [-2200, -1000])]

export const forest = line(
  [296, -95], [324, 72], [417, 60], [424, 103], [1258, -20],
  [1110, -904], [281, -813], [216, -885], [161, -854],
)

// Margem de Iranduba e várzeas do Careiro, separadas pelo Solimões.
export const islands: Point[][] = [
  line(
    [-2200, 915], [-1986, 955], [-1901, 1071], [-1766, 1186], [-1788, 1273],
    [-1738, 1239], [-1674, 1283], [-1477, 1287], [-1427, 1323], [-1429, 1368],
    [-1212, 1444], [-1195, 1486], [-1278, 1531], [-1165, 1482], [-1042, 1521],
    [-965, 1486], [-909, 1522], [-854, 1566], [-819, 1559], [-810, 1514],
    [-874, 1475], [-902, 1380], [-875, 1328], [-827, 1372], [-804, 1451],
    [-742, 1489], [-763, 1518], [-818, 1480], [-765, 1528], [-772, 1586],
    [-720, 1588], [-446, 1575], [-394, 1572], [-338, 1642], [-308, 1635],
    [-252, 1735], [-201, 1714], [-177, 1758], [-70, 1791], [47, 1902],
    [112, 1914], [163, 1975], [109, 2023], [21, 2061], [82, 2080], [99, 2194],
    [151, 2166], [185, 2193], [283, 2153], [380, 2043], [482, 2009], [505, 1879],
    [591, 1714], [648, 1727], [663, 1641], [731, 1541], [888, 1483], [947, 1397],
    [947, 1540], [952, 1858], [892, 1964], [787, 2044], [625, 2113], [479, 2132],
    [14, 2365], [-257, 2648], [-491, 2829], [-1000, 3100], [-2200, 3100],
  ),
  line(
    [2100, 935], [2009, 956], [1685, 1093], [1438, 1205], [1165, 1253],
    [1255, 1800], [1230, 2003], [630, 2846], [407, 3100], [2100, 3100],
  ),
]

// A água barrenta vem de sudoeste, encontra o Negro na ponta do Catalão
// e segue pela margem sul do Amazonas. A separação entre cores é ilustrativa.
export const solimoes = line(
  [-1000, 3100], [-491, 2829], [-257, 2648], [14, 2365], [479, 2132],
  [625, 2113], [787, 2044], [892, 1964], [952, 1858], [947, 1540], [947, 1397],
  [1010, 1324], [1073, 1189], [1160, 1138], [1217, 1080], [1356, 995],
  [1462, 934], [1590, 802], [1745, 749], [1910, 621], [2100, 604],
  [2100, 3100],
)

export const bridge = line([-694, 1066], [-869, 1300], [-877, 1335])
export const runway = line([-618, 386], [-376, 386])
export const beaches = [
  line([-1058, 646], [-1022, 651], [-993, 660], [-960, 685]),
  line([-1406, 309], [-1373, 317], [-1322, 345], [-1270, 377]),
]

function creek(name: string, width: number, ...path: Pair[]) {
  return { name, width, points: line(...path) }
}

// A travessia regular e o furo da cheia seguem exatamente o leito desenhado.
export const janauari = {
  stop: [-326, 2125] as Pair,
  west: line([-551, 1560], [-509, 1712], [-472, 1838], [-417, 1896], [-380, 1981], [-329, 2031], [-291, 2084]),
  east: line([-296, 2169], [-137, 2146], [-61, 2209], [91, 2182], [107, 2078], [170, 1994]),
}

export const rivers = [
  creek('Tarumã-Açu', 3.8, [-1110, -550], [-1050, -286], [-1079, -119], [-1063, -21],
    [-1012, 62], [-995, 180], [-1060, 298], [-1111, 414], [-1160, 462]),
  creek('Igarapé do Gigante', 1.1, [-679, 797], [-706, 747], [-751, 758], [-848, 729],
    [-918, 698], [-983, 635], [-1001, 579], [-1039, 568], [-1052, 520]),
  creek('Igarapé do Mindu', 0.85, [682, 137], [695, 231], [665, 333], [623, 382],
    [533, 487], [318, 675], [-5, 826], [-38, 819], [-45, 847], [-214, 959],
    [-231, 1007], [-288, 1031]),
  creek('Igarapé da Cachoeira Grande', 0.95, [-520, 753], [-560, 810], [-536, 882],
    [-484, 912], [-471, 949], [-288, 1031], [-295, 1060], [-286, 1090], [-336, 1156]),
  creek('Igarapé do Franco', 0.8, [-638, 880], [-601, 916], [-557, 989],
    [-573, 1025], [-496, 1106], [-407, 1139], [-347, 1135], [-336, 1156]),
  creek('Igarapé de São Raimundo', 1.6, [-336, 1156], [-335, 1195], [-319, 1220],
    [-323, 1256], [-357, 1308]),
  creek('Igarapé do Quarenta', 1.1, [375, 1085], [106, 1270], [-60, 1365], [-97, 1362]),
  creek('Igarapé do Mestre Chico', 0.9, [-95, 1268], [-97, 1362]),
  creek('Igarapé de Educandos', 1.4, [-97, 1362], [-110, 1405], [-137, 1455]),
  {
    name: 'Canal do Janauari', width: 3.2,
    points: [...janauari.west, project(...janauari.stop), ...janauari.east],
  },
  creek('Furo do Paracuúba', 2.6, [91, 2182], [115, 2308], [126, 2342]),
  creek('Lago do Aleixo', 2.8, [1354, 845], [1250, 883], [1204, 955], [1052, 1039], [1033, 1129]),
]

// Vias contextuais sem paradas. Os trechos percorríveis ficam em links.
export const backroads = [
  line([435, 614], [341, 671], [280, 742]), // Rua José Romão
  line([299, 502], [374, 473], [422, 431], [446, 366]), // Avenida Coronel Sávio Belota
  line([-304, 1340], [-267, 1347], [-81, 1346]), // Avenida Sete de Setembro
  line([-575, 787], [-366, 783]), // Rua Professor Abílio Alencar
  line([-265, 1234], [-95, 1229]), // Avenida Tarumã
  line([-11, 1326], [-64, 1361], [-106, 1357], [-149, 1370], [-183, 1405]), // Avenida Lourenço da Silva Braga
  line([-218, 1410], [-191, 1347], [-192, 1267], [-216, 1197]), // Avenida Joaquim Nabuco
  line([-145, 1287], [-143, 1159]), // Rua Jonathas Pedrosa
  line([-121, 1364], [-118, 1160]), // Avenida Duque de Caxias
  line([-167, 1160], [-172, 1347]), // Rua Major Gabriel
  line([-152, 1329], [-154, 1160]), // Rua Emílio Moreira
  line([-255, 1298], [-252, 1160]), // Rua Ferreira Pena
  line([-78, 1271], [-112, 1262], [-310, 1257]), // Avenida Leonardo Malcher
  line([-78, 1286], [-313, 1277]), // Rua Ramos Ferreira
  line([-94, 1347], [-100, 1344], [-88, 1293], [-100, 1199]), // Rua General Glicério
  line([-45, 1216], [-174, 1218]), // Rua Japurá
  line([-93, 928], [-101, 1064]), // Avenida Jornalista Umberto Calderaro Filho
  line([-484, 1191], [-365, 1184]), // Rua Comandante Vicente da Cruz
  line([-421, 1224], [-438, 1203], [-475, 1201], [-494, 1181], [-498, 1154], [-524, 1149], [-507, 1103]), // Rua Padre Agostinho Caballero Martins
  line([-118, 1199], [-20, 1202], [31, 1165]), // Avenida Codajás
  line([-15, 1200], [-20, 1328]), // Avenida Maués
  line([-1, 1311], [-11, 1281], [-6, 1195]), // Avenida Marques da Silveira
  line([59, 1295], [174, 1225]), // Avenida Manaus 2000
  line([79, 1112], [120, 1065], [110, 988]), // Rua Bernardo Michiles
  line([454, 755], [482, 759], [549, 710], [590, 696], [616, 717], [639, 787], [679, 813], [704, 860], [735, 889], [765, 973], [782, 984], [819, 979], [843, 986], [868, 1017], [920, 973]), // Avenida Cosme Ferreira
  line([-44, 873], [51, 950]), // Avenida Vía Láctea
  line([-594, 539], [-639, 530], [-696, 497], [-757, 484]), // Avenida do Futuro
  line([145, -87], [196, -72], [198, -36], [183, -11], [186, 34]), // Avenida Curaçao
  line([402, 267], [429, 268], [456, 254], [542, 237]), // Rua Francisca Mendes
  line([660, 248], [619, 194], [601, 86]), // Avenida Nossa Senhora da Conceição
  line([181, 955], [192, 920], [190, 890], [202, 868], [193, 845]), // Avenida Beira Rio
  line([109, 633], [-66, 631]), // Rua Visconde de Porto Seguro
  line([-514, 766], [-517, 884], [-550, 887]), // Rua da Prosperidade
  line([-367, 765], [-514, 766]), // Rua Criciúma
  line([-407, 739], [-441, 757], [-593, 754]), // Rua Ovídio Gomes Monteiro
  line([-439, 808], [-323, 802]), // Rua Lóris Cordovil
  line([-488, 972], [-434, 968], [-418, 944], [-371, 922]), // Avenida Jacira Reis
  line([637, 951], [538, 884], [509, 884], [505, 875]), // Rua Armando Mendes
  line([921, 604], [920, 648], [890, 707], [875, 786], [838, 822], [777, 860]), // Avenida dos Oitis
  line([643, 791], [736, 747], [738, 699], [774, 639]), // Rua dos Açaizeiros
  line([570, 452], [604, 438], [641, 392], [717, 281], [736, 219]), // Avenida Brigadeiro Hilário Gurjão
  line([592, 386], [605, 375], [754, 455]), // Avenida Itaúba
  line([328, 448], [386, 614]), // Rua João Câmara
  line([109, 196], [76, 199], [32, 243], [-10, 248]), // Rua Professor Manoel Belém
  line([64, -2], [40, -140]), // Avenida Mulateiro
  line([-585, 185], [-463, 196]), // Rua Beija-flor Vermelho
  line([-473, -14], [-391, 55], [-335, 83]), // Avenida Dona Otília
  line([-508, -167], [-783, -156]), // Avenida da Floresta
  line([848, 590], [808, 592], [791, 578], [794, 560], [786, 554], [721, 555]), // Rua Jatubú
  line([-245, 795], [-135, 774]), // Rua Desembargador Gaspar Guimarães
  line([135, 324], [134, 364], [174, 372], [170, 501]), // Avenida Timbiras
  line([-134, 1178], [-135, 1367]), // Rua Visconde de Porto Alegre
  line([-213, 248], [-287, 169], [-326, 106], [-331, 77], [-311, -46], [-284, -87], [-172, -199]), // Avenida Torquato Tapajós
  line([754, 455], [791, 307]), // Avenida Mirra
  line([-175, -193], [-83, -143], [100, -134]), // Avenida Sete de Maio
  line([86, 0], [92, 95], [85, 128], [99, 196]), // Avenida Samaúma
  line([17, -1], [-38, 14], [-83, 14], [-183, -32]), // Avenida Arquiteto José Henriques Bento Rodrigues
  line([104, 319], [109, 196]), // Avenida Atroaris
  line([-463, 618], [-353, 655]), // Avenida Cravina dos Poetas
  line([635, 633], [760, 667]), // Rua Violeta Bayma
  line([-452, 1], [-485, 106], [-481, 120], [-466, 121]), // Avenida Ponta Negra
  line([518, 1229], [557, 1229], [625, 1262], [664, 1238]), // Avenida Arica
  line([-290, 1212], [-276, 1218], [-274, 1333]), // Rua Luiz Antony
  line([-840, 570], [-851, 769]), // Avenida Cecília Meireles
  line([850, 810], [841, 794], [858, 755], [855, 701], [836, 649], [848, 590]), // Rua Marcos Pozzetti
  line([149, 166], [155, 40]), // Avenida das Flores
  line([-466, 635], [-495, 652], [-613, 643]), // Avenida Dublim
  line([-552, 550], [-542, 552], [-524, 590], [-490, 596], [-463, 618]), // Rua Goiânia
  line([-468, 578], [-342, 579]), // Rua Gurupi
  line([553, 453], [430, 413]), // Rua Itaeté
]
