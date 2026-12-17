// Original landscape and poster illustrations, rendered at build time.
import { Resvg } from '@resvg/resvg-js'
import { PNG } from 'pngjs'
import sharp from 'sharp'
let seed = 76
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
const p = (fill, d) => '<path fill="' + fill + '" d="' + d + '"/>'
const line = (s, d, w = 1) =>
  '<path fill="none" stroke="' +
  s +
  '" stroke-width="' +
  w +
  '" d="' +
  d +
  '"/>'
const circle = (c, x, y, r) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'
const rect = (c, x, y, w, h) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  c +
  '"/>'
const group = (x, y, s, a, body) =>
  '<g transform="translate(' +
  x +
  ' ' +
  y +
  ') rotate(' +
  a +
  ') scale(' +
  s +
  ')">' +
  body +
  '</g>'
function render(name, w, h, bg, body) {
  const source =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '">' +
    rect(bg, 0, 0, w, h) +
    body +
    '</svg>'
  const img = PNG.sync.read(
    new Resvg(source, { fitTo: { mode: 'zoom', value: 2 } }).render().asPng(),
  )
  for (let i = 0; i < img.data.length; i += 4) {
    const noise = (rand() + rand() - 1) * 15
    for (let j = i; j < i + 3; j++)
      img.data[j] = Math.max(0, Math.min(255, img.data[j] + noise))
  }
  sharp(img.data, {
    raw: { width: img.width, height: img.height, channels: 4 },
  })
    .webp({ quality: 91 })
    .toFile('public/' + name + '.webp')
}
const birds = (x, y, s, c) =>
  group(
    x,
    y,
    s,
    0,
    many(5, (i) =>
      group(
        [0, 26, 45, 67, 34][i],
        [0, -13, -4, -22, 13][i],
        1 - i * 0.11,
        i * 6 - 15,
        p(c, 'M-12 -4 Q-5 -4 0 0 Q5 -6 13 -5 Q5 -3 0 3 Q-5 -1 -12 -4'),
      ),
    ),
  )
const cloud = (x, y, s, c) =>
  group(
    x,
    y,
    s,
    0,
    p(
      c,
      'M0 0 Q8 -4 34 -4 Q50 -20 69 -13 Q95 -45 128 -18 Q150 -20 158 -8 Q182 -7 193 -2 L238 0Z M40 6H116L69 8Z',
    ),
  )
const turbine = (x, y, s, a) =>
  group(
    x,
    y,
    s,
    0,
    p('#fffde6', 'M-1 0L-4 126H4L1 0Z') +
      p('#94c9ae', 'M0 0L0 126H4L1 0Z') +
      many(3, (i) =>
        group(
          0,
          0,
          1,
          a + i * 120,
          p('#fffef2', 'M-1 -2 L-4 -16 Q-5 -31 1 -91 Q4 -60 3 -26 L1 -1Z'),
        ),
      ) +
      circle('#fffce0', 0, 0, 4),
  )
const tree = (x, y, h, c) =>
  group(
    x,
    y,
    h / 100,
    0,
    p(
      c,
      'M0 -100 L6 -77 3 -79 11 -61 6 -63 14 -44 8 -46 17 -27 10 -29 20 -8 2 -10 2 0 -2 0 -2 -9 -19 -6 -11 -28 -17 -26 -8 -47 -14 -43 -5 -64 -10 -60 -3 -80 -6 -78Z',
    ),
  )
const woods = (x, y, n, dy, h, c, space) =>
  many(n, (i) => tree(x + i * space, y + i * dy, h * (0.3 + 0.75 * rand()), c))
const green = '#073e34',
  cream = '#fff4bc'
render(
  'green',
  1200,
  300,
  '#90dac2',
  circle(cream, 945, 107, 82) +
    cloud(720, 54, 0.61, '#dff3c9') +
    cloud(992, 76, 1, '#edfccf') +
    cloud(820, 102, 0.44, '#e8f7cb') +
    p(
      '#c8e9b1',
      'M550 150L779 77 820 110 846 96 923 138 1080 97 1200 129V300H550Z',
    ) +
    p(
      '#67b39a',
      'M440 130L660 34 765 129 816 104 890 138 941 124 1000 143 1060 109 1090 114 1200 37V300H440Z',
    ) +
    p(
      '#399686',
      'M470 106L654 61 774 148 856 132 952 176 1100 118 1200 104V300H490Z',
    ) +
    p('#167464', 'M650 180Q791 118 937 183 Q1050 142 1200 109V300H650Z') +
    woods(1050, 153, 54, -0.42, 19, '#167464', 3) +
    turbine(1000, 112, 0.53, 53) +
    turbine(1099, 88, 0.77, -13) +
    turbine(894, 133, 0.4, -37) +
    p('#b8db62', 'M715 211Q921 198 1064 168Q1148 148 1200 158V300H715Z') +
    p('#70b75a', 'M817 233C929 191 1100 199 1200 146V300H817Z') +
    turbine(813, 96, 0.94, -42) +
    p('#91cc60', 'M440 118Q750 150 890 213Q970 235 1200 200V300H440Z') +
    p('#40924f', 'M560 160Q706 138 873 212T1200 192V300H560Z') +
    woods(601, 176, 60, 0.65, 25, '#338552', 4) +
    p('#217c50', 'M575 152C810 206 949 194 1111 245L1174 300H500Z') +
    p(
      '#fbec9e',
      'M997 193 C876 205 1088 213 958 228 S862 264 1097 300 H950 C739 244 921 233 950 227 C1075 208 873 208 997 193Z',
    ) +
    p('#0a5c48', 'M990 280Q1112 214 1200 199V301H916Z') +
    woods(1010, 277, 55, -0.97, 49, '#0a5c48', 4) +
    p('#084938', 'M964 300Q1108 244 1200 247V301Z') +
    woods(1140, 263, 17, -0.7, 132, '#084938', 5) +
    p('#0f5d47', 'M0 0H566Q649 135 775 186Q850 208 936 285L966 300H0Z') +
    woods(640, 164, 50, 1.95, 52, '#0f5d47', 4) +
    p(green, 'M0 0H528Q585 74 635 161Q694 251 917 300H0Z') +
    woods(537, 71, 27, 5.5, 99, green, 4) +
    woods(634, 216, 48, 1.65, 87, green, 4) +
    tree(694, 250, 136, green) +
    tree(727, 264, 114, green) +
    tree(764, 270, 84, green) +
    tree(600, 202, 209, green) +
    birds(934, 47, 0.63, '#11614f') +
    birds(712, 55, 0.41, '#11614f'),
)
function city(bg, far, mid, dark, glow) {
  return (
    circle(far, 321, 102, 99) +
    circle(glow, 321, 102, 80) +
    many(85, () =>
      circle('#ffffff', rand() * 600, rand() * 165, rand() * 1.32),
    ) +
    many(5, (i) =>
      line(
        '#e4e6ff',
        'M' + (90 + i * 122) + ' ' + rand() * 140 + 'l' + (26 + i * 6) + ' -16',
        1.25,
      ),
    ) +
    many(2, (k) =>
      many(58, (i) => {
        const h = 25 + rand() * 100 + k * 30 + Math.abs(i - 30) * 2
        return (
          rect([far, mid][k], i * 11, 270 - h, 12 + rand() * 21, h) +
          rect(mid, i * 11, 250 - h, 2, h)
        )
      }),
    ) +
    many(22, (i) => {
      const x = i * 29 - 12,
        h = 20 + rand() * 90 + Math.abs(i - 11) * 10
      return (
        rect(dark, x, 275 - h, 33, h) +
        rect(dark, x + 4, 265 - h, 18, 15) +
        rect(mid, x + 27, 275 - h, 6, h) +
        many(10, (j) =>
          rect(
            rand() > 0.4 ? far : glow,
            x + 3 + Math.floor(rand() * 4) * 5,
            279 - h + j * 9,
            3,
            2,
          ),
        )
      )
    }) +
    p(
      dark,
      'M389 270V58L410 43V29H418V43L435 57V270Z M413 40L415 0L417 40Z M163 270V96L185 76V270Z',
    ) +
    many(
      19,
      (i) =>
        rect(far, 394, 69 + i * 9, 16, 2) + rect(glow, 423, 77 + i * 9, 4, 1),
    ) +
    p(mid, 'M417 45L420 201L417 261Z M171 99L178 89V200Z') +
    p(dark, 'M0 255L305 208L600 249V270H0Z') +
    many(16, (i) =>
      line(
        i % 4 === 0 ? glow : far,
        'M310 208L' + (i * 83 - 320) + ' 270',
        1.7,
      ),
    ) +
    many(7, (i) => line(mid, 'M0 ' + (208 + i * i * 2) + 'H600', 1))
  )
}
render(
  'neural',
  600,
  270,
  '#2f36ba',
  city('#2f36ba', '#6865ec', '#3234ad', '#101259', '#ffaac8'),
)
render(
  'pulse',
  600,
  270,
  '#08868c',
  city('#08868c', '#3dafaa', '#0b7877', '#013439', '#faffad'),
)
function summit(a, b, c, d) {
  return (
    circle(b, 285, 143, 123) +
    many(8, (i) => line(b, 'M0 ' + (57 + 10 * i) + 'h200', 2)) +
    p(c, 'M0 152L190 270H0ZM0 182L234 270H0ZM404 260L600 75V270Z') +
    many(8, (i) =>
      p(
        i % 2 ? b : c,
        'M' + (i * 30 - 130) + ' 270L240 196L' + (i * 30 - 114) + ' 270Z',
      ),
    ) +
    many(8, (i) => {
      const x = 354 - i * 37,
        y = 87 + i * 24
      return (
        rect(d, x, y, 42, 231) +
        p(c, 'M' + (x + 41) + ' ' + y + 'l233 129v210l-233 -70Z')
      )
    }) +
    p(
      d,
      'M362 88L367 68L365 56L373 51L380 55L385 47L387 49L382 61L375 60L374 69L378 88H374L370 73L365 88Z',
    ) +
    circle(d, 370, 46, 5) +
    line(d, 'M386 87V18', 2) +
    p(c, 'M387 18Q400 12 415 19T445 18Q425 38 387 37Z') +
    birds(194, 59, 0.72, d)
  )
}
render('brand', 600, 270, '#ff8b40', summit(0, '#ffda83', '#ed441e', '#57172b'))
render(
  'capital',
  600,
  270,
  '#7ac3d3',
  summit(0, '#f7e3a3', '#307a9c', '#142f54'),
)
function sail(sky, sun, far, mid, sea, navy) {
  return (
    circle(sun, 226, 107, 74) +
    cloud(34, 73, 0.8, '#fff6d4') +
    cloud(345, 53, 0.57, '#efffe7') +
    p(
      far,
      'M0 42L103 99 146 108 216 160 318 158 457 87 488 107 600 35V222H0Z',
    ) +
    p(
      mid,
      'M0 73L55 91 82 88 128 136 155 145 203 176H305L445 134 480 111 529 110 600 75V226H0Z',
    ) +
    rect(sea, 0, 171, 600, 99) +
    p(
      navy,
      'M0 61L41 83 76 131 90 136 106 165 171 193 0 221ZM600 52L562 68 508 146 456 162 413 188 600 203Z',
    ) +
    many(84, (i) => {
      const y = 172 + rand() * 98
      return rect(
        i % 4 === 0 ? navy : far,
        rand() * 600,
        y,
        rand() * 60,
        rand() * 2.5,
      )
    }) +
    many(27, (i) =>
      rect(
        sun,
        212 + rand() * 44 - i * 1.3,
        173 + i * 3.5,
        rand() * 45 + 5,
        1 + rand() * 2,
      ),
    ) +
    p(navy, 'M266 211Q325 218 385 204L364 225L289 225Z') +
    p(
      '#fff9db',
      'M326 34Q314 149 268 203L326 193Z M333 58Q378 117 378 196L333 205Z',
    ) +
    p(sun, 'M333 58Q365 134 352 202L333 205Z') +
    line(navy, 'M330 28V212', 2) +
    p('#ef613c', 'M329 28L299 36H329Z') +
    birds(419, 72, 0.76, navy) +
    birds(147, 37, 0.43, navy)
  )
}
render(
  'horizon',
  600,
  270,
  '#6bdaeb',
  sail(0, '#ffedb8', '#8bd9d9', '#34a4bd', '#0f91b3', '#063957'),
)
render(
  'field',
  600,
  270,
  '#ffbb90',
  sail(0, '#fff1ae', '#e7a09e', '#ab6885', '#704367', '#381e51'),
)
for (const [id, bg, a, b, c] of [
  ['shape', '#f7bad4', '#eb4430', '#83154b', '#fff1a7'],
  ['wave', '#9b9bfa', '#492dbd', '#ff9655', '#f6f1da'],
  ['orbit', '#1a2252', '#5153ae', '#fa6371', '#ffdd8c'],
  ['launch', '#b2cfed', '#2969ac', '#092960', '#fcfdc5'],
  ['forest', '#c7f0cf', '#1d854d', '#073e34', '#fff293'],
]) {
  const space = id === 'launch' || id === 'orbit'
  render(
    id,
    600,
    270,
    bg,
    space
      ? many(90, () => circle(c, rand() * 600, rand() * 270, rand() * 2)) +
          circle(a, 302, 133, 121) +
          circle(b, 311, 126, 110) +
          circle(c, 356, 92, 65) +
          many(16, (i) =>
            group(
              295,
              135,
              1,
              -23,
              line(c, 'M-216 0Q-221 48 0 ' + (25 + i * 3) + 'T224 0', 1.4),
            ),
          ) +
          circle(c, 105, 152, 15)
      : many(10, (i) =>
          group(
            300,
            135,
            1,
            i * 36,
            p([a, b, c][i % 3], 'M0 0C-315 -120 -303 143 0 0Z'),
          ),
        ) +
          circle(bg, 300, 135, 59) +
          circle(b, 300, 135, 36),
  )
}

// A set of screen-printed posters for the additional demo competitions.
for (const [id, sky, far, near, sun] of [
  ['market', '#ffcca2', '#fa5939', '#8d1e40', '#fff39e'],
  ['reef', '#5cd8e4', '#0889b5', '#00436d', '#fff2b9'],
]) {
  render(
    id,
    600,
    270,
    sky,
    circle(sun, 305, 110, 90) +
      many(6, (i) =>
        group(
          -i * 38,
          120 + 25 * i,
          1,
          0,
          p(
            i < 2 ? far : near,
            'M0 0 q60 -50 120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0 V180 H0 Z',
          ) +
            line(
              i % 2 ? sky : sun,
              'M0 6 q60 -50 120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0',
              3,
            ),
        ),
      ),
  )
}
for (const [id, bg, a, b, c] of [
  ['voices', '#311869', '#8152ed', '#ff9384', '#ffdb95'],
  ['paper', '#fff3c7', '#f299b0', '#cf3532', '#064543'],
  ['refill', '#ffbd56', '#f34c2f', '#63254b', '#fff0b7'],
  ['wayfinding', '#154299', '#3477dd', '#99e8e3', '#ffcd2a'],
]) {
  render(
    id,
    600,
    270,
    bg,
    id === 'voices' || id === 'refill'
      ? many(35, (i) => {
          const h =
            15 + 100 * Math.abs(Math.sin(i * 0.29)) * (0.4 + rand() * 0.6)
          return line(
            [a, b, c][Math.floor(i / 4) % 3],
            'M' + (12 + i * 17) + ' ' + (135 - h) + 'v' + 2 * h,
            11,
          )
        })
      : many(12, (i) =>
          group(
            i * 58 - 72,
            135,
            1,
            0,
            p(
              [a, b, c, bg][i % 4],
              'M0 -160 L118 0 0 160 H-60 L58 0 -60 -160 Z',
            ),
          ),
        ),
  )
}
