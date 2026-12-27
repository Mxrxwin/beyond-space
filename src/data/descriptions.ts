import type { Body, Language, TextPair } from '../atlas/types.js'

const notes: Record<string, TextPair> = {
  milky: [
    'Our Sun orbits in a spiral arm about 26,700 light-years from the centre. The view from outside the disk is a reconstruction.',
    'Солнце находится в спиральном рукаве, примерно в 26 700 световых лет от центра. Вид диска со стороны реконструирован.',
  ],
  sgr: [
    'Stars orbit an invisible mass at the heart of our galaxy. The Event Horizon Telescope released an image of its shadow in 2022.',
    'В центре Галактики звёзды обращаются вокруг невидимой массы. В 2022 году Телескоп горизонта событий показал изображение её тени.',
  ],
  m87star: [
    'The first published image of a black hole shadow came from this galaxy in 2019.',
    'В 2019 году астрономы впервые опубликовали изображение тени чёрной дыры в этой галактике.',
  ],
  andromeda: [
    'The nearest large spiral galaxy is visible to the naked eye from a dark sky. Its light has travelled for about 2.5 million years.',
    'Ближайшую крупную спиральную галактику видно невооружённым глазом вдали от городских огней. Свет шёл к нам около 2,5 млн лет.',
  ],
  orion: [
    'A nearby stellar nursery glows as ultraviolet light from young stars ionizes the surrounding gas.',
    'В этой области звездообразования ультрафиолет молодых звёзд заставляет светиться окружающий газ.',
  ],
  crab: [
    'This expanding shell marks the supernova recorded in 1054. A pulsar spins at its centre.',
    'Так выглядит остаток вспышки сверхновой 1054 года. В центре туманности вращается пульсар.',
  ],
  pleiades: [
    'Hot, blue stars illuminate dust in this open cluster. Four members are marked here.',
    'Горячие голубые звёзды освещают пыль в рассеянном скоплении. На карте отмечены четыре участницы.',
  ],
  quasar: [
    'Gas falling towards a supermassive black hole powers this bright galactic nucleus. The disk is illustrative. The distance is comoving.',
    'Вещество, падающее к сверхмассивной чёрной дыре, питает яркое ядро галактики. Диск показан условно. Указано сопутствующее расстояние.',
  ],
  galaxy: [
    'This galaxy contains stars, gas, dust and dark matter bound by gravity. Its shape and orientation are illustrative.',
    'Гравитация объединяет звёзды, газ, пыль и тёмную материю. Форма и ориентация галактики показаны условно.',
  ],
  cluster: [
    'A collection of galaxies held together by gravity. Its diffuse appearance is a reconstruction.',
    'Скопление галактик удерживает гравитация. На карте приведена реконструкция.',
  ],
  star: [
    'The map uses the direction and estimated distance of this source. Its colour approximates its spectral class.',
    'Положение основано на направлении и оценке расстояния до источника. Цвет передаёт его спектральный класс.',
  ],
}
const morphologyNotes: Record<string, TextPair> = {
  globular: [
    'Gravity binds a dense, roughly spherical collection of stars. The core appears brighter because more stars overlap along our line of sight.',
    'Гравитация удерживает звёзды в плотном шаре. Ближе к центру вдоль луча зрения попадает больше звёзд, поэтому ядро кажется ярче.',
  ],
  open: [
    'These stars formed in the same cloud. As the cluster travels through the Galaxy, some stars gradually escape.',
    'Эти звёзды образовались в общем облаке. Двигаясь по Галактике, скопление постепенно теряет часть звёзд.',
  ],
  planetary: [
    'A dying star shed its outer layers. Ultraviolet light from its exposed core makes the gas glow.',
    'Умирающая звезда сбросила внешние оболочки. Ультрафиолет горячего ядра заставляет газ светиться.',
  ],
  nebula: [
    'This cloud of gas and dust is part of the Milky Way. The optical survey image shows the sky in its direction.',
    'Это облако газа и пыли находится в Млечном Пути. На оптическом снимке виден участок неба в его направлении.',
  ],
  cloud: [
    'A gap in the dust reveals a dense field of Milky Way stars at different distances. A single distance only approximates this view.',
    'Через просвет в пыли видны звёзды Млечного Пути на разных расстояниях. На карте указана условная дистанция.',
  ],
}

export function description(o: Body, lang: Language) {
  return (o.note || morphologyNotes[o.morph ?? ''] || notes[o.id] || notes[o.type])[lang]
}
