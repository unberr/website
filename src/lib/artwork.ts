// Procedural starry mountain-lake artwork, matching the original scene markup.
export function createSceneMarkup(): string {
  // Fixed seed so the landscape stays consistent across visits.
  let seed = 134;
  function random(): number {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const repeat = (count: number, draw: (index: number) => string): string =>
    Array.from({ length: count }, (_, i) => draw(i)).join('');
  const path = (d: string, opacity = 1): string => '<path opacity="' + opacity + '" d="' + d + '"/>';

  function treeShape(): string {
    let d = 'M-1 0V-75H1V0Z';
    for (let i = 0; i < 10; i++) {
      const top = -100 + i * 8;
      const w = 6 + i * 1.35;
      for (const s of [-1, 1]) {
        const tip = s * w * (.7 + random() * .5);
        d += 'M0 ' + top + 'l' + tip + ' 20 0 2 ' + (-tip * .43) + ' -4 0 3 ' + (-tip * .57) + ' -4Z';
      }
    }
    return path(d);
  }

  function pine(x: number, y: number, h: number): string {
    return `<use href="#fir" transform="translate(${x} ${y}) scale(${h / 100})"/>`;
  }

  function outlinePines(): string {
    // Sparse contours keep the shoreline legible even at phone widths.
    const trees: Array<[number, number, number]> = [
      [141, 190, 49], [157, 191, 34], [97, 196, 57], [56, 194, 71],
      [577, 186, 31], [612, 188, 42], [667, 191, 64],
      [114, 199, 88], [70, 208, 156], [22, 227, 235],
      [596, 196, 93], [644, 222, 160], [691, 239, 250],
    ];
    return trees.map(([x, y, h]) => `<use href="#fir-outline"
    transform="translate(${x} ${y}) scale(${h / 100})"
    stroke-opacity="${h > 85 ? .95 : .56}" stroke-width="${h > 85 ? 1.15 : .8}"/>`).join('');
  }

  function bank(y: number, height: number, reverse: boolean): string {
    const edge = (x: number): number => y - height * Math.pow(1 - x / 365, 1.8) + Math.sin(x / 24) * 3;
    let d = 'M0 180';
    for (let x = 0; x <= 365; x += 5) d += 'L' + x + ' ' + (edge(x) - random() * 2);
    return '<g ' + (reverse ? 'transform="translate(720 0) scale(-1 1)"' : '') + '>' +
      path(d + 'V186H0Z') + repeat(120, () => {
        const x = random() * 355;
        return pine(x, edge(x) + 2, (3 + random() * 32) * (1 - x / 370));
      }) + '</g>';
  }

  // The SVG timeline runs the whole scene, including the staggered wavelets.
  function pulse(low: number, high: number, period: number, offset: number): string {
    return `<animate attributeName="opacity" values="${low};${high};${low}"
    dur="${period}s" begin="-${offset}s" repeatCount="indefinite"
    calcMode="spline" keySplines=".42 0 .58 1;.42 0 .58 1"/>`;
  }

  function reflections(): string {
    // Use a separate sequence so the forest and stars retain their original positions.
    const saved = seed;
    seed = 838;
    const lines = repeat(92, i => {
      const depth = random();
      const y = 181 + 67 * depth;
      const spread = 12 + depth * 42;
      const center = (random() * 2 - 1);
      const x = 372 + center * spread;
      const w = 3 + random() * (10 + 16 * depth);
      const drift = 3 + random() * 8;
      const duration = 2.4 + random() * 2.7;
      const start = random() * duration;
      const glint = (.3 + random() * .65) * (1 - .6 * Math.abs(center));
      const direction = i % 2 ? 1 : -1;
      return `<path d="M${x - w / 2} ${y}h${w}" stroke-width="${.6 + depth}" stroke-linecap="round">
      ${pulse(.035, glint, duration, start)}
      <animateTransform attributeName="transform" type="translate"
        from="${-direction * drift} -1" to="${direction * drift} 1"
        dur="${duration}s" begin="-${start}s" repeatCount="indefinite"/>
    </path>`;
    });
    seed = saved;
    return lines;
  }

  // A travelling curve keeps the base of the smoke anchored to the chimney.
  function smoke(): string {
    const frames = Array.from({ length: 33 }, (_, frame) => {
      const phase = frame * Math.PI / 16;
      return 'M546 138' + repeat(36, i => {
        const t = (i + 1) / 36;
        const wind = 13 * t * t + 7 * t * Math.sin(phase - 8 * t) + 2 * t * Math.cos(2 * phase - 13 * t);
        return 'L' + (546 + wind).toFixed(2) + ' ' + (138 - 48 * t).toFixed(2);
      });
    });
    return `<path fill="none" stroke="url(#smoke)" stroke-width="1.85" d="${frames[0]}">
    <animate attributeName="d" values="${frames.join(';')}" dur="5s" repeatCount="indefinite"/>
  </path>`;
  }

  return `<defs>
 <g id="fir">${treeShape()}</g>
 <path id="fir-outline" d="M0-100L-6-81-3-83-10-66-5-68-14-50-8-53-17-35-10-38-20-20-1-26-1 0H1V-26L20-20 10-38 17-35 8-53 14-50 5-68 10-66 3-83 6-81Z" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
 <linearGradient id="water" x2="0" y2="1">
 <stop stop-color="var(--glow)" stop-opacity=".5"/><stop offset="1" stop-color="var(--shade)" stop-opacity=".88"/>
 </linearGradient>
 <linearGradient id="sky" x2="0" y2="1">
 <stop stop-color="var(--zenith)"/><stop offset=".78" stop-color="var(--glow)" stop-opacity=".77"/>
 </linearGradient>
 <linearGradient id="smoke" x2="0" y2="1">
   <stop stop-color="currentColor" stop-opacity="0"/>
   <stop offset="1" stop-color="currentColor" stop-opacity=".87"/>
 </linearGradient>
 <linearGradient id="trail">
   <stop stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/>
 </linearGradient>
 <radialGradient id="lamp">
   <stop stop-color="currentColor" stop-opacity=".65"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/>
 </radialGradient>
 <g id="spark"><path d="M0 -5L1 -1 4 0 1 1 0 5 -1 1 -4 0 -1 -1Z"/></g>
 </defs>
 <!-- Outline styling is inherited from this wrapper only. The masked
      instance references the inner drawing, retaining its original shades. -->
 <g id="lake-outline">
 <g id="lake-art" stroke-linejoin="round">
 <rect width="720" height="250" fill="var(--sky-fill, url(#sky))"/>
 <g fill="currentColor">
 ${repeat(105, i => {
   const x = random() * 720;
   const y = random() * 128;
   const r = .3 + random() * .75;
   const opacity = random();
   const twinkle = y < 82 && r > .72 ? pulse(.12, .95, 3 + i % 5, i % 7) : '';
   return `<circle cx="${x}" cy="${y}" r="${r}" opacity="${opacity}">${twinkle}</circle>`;
 })}
 <use href="#spark" x="195" y="46">${pulse(.18, 1, 4.4, 1)}</use>
 <use href="#spark" x="464" y="31">${pulse(.2, 1, 5.6, 4)}</use>
 <use href="#spark" x="635" y="63">${pulse(.1, 1, 3.8, 2)}</use>
 <g opacity="0">
   <path fill="url(#trail)" d="M0 0L64 -24 0 1.6Z"/>
   <circle r="1.3"/>
   <animateTransform attributeName="transform" type="translate" values="314 4;130 73;130 73"
     keyTimes="0;.07;1" begin="-12s" dur="16s" repeatCount="indefinite"/>
   <animate attributeName="opacity" values="0;.95;0;0" keyTimes="0;.025;.07;1"
     begin="-12s" dur="16s" repeatCount="indefinite"/>
 </g>
 <circle cx="372" cy="85" r="44" fill="var(--moon, currentColor)" stroke="var(--line, none)" stroke-width="1.5"/>
 <circle cx="372" cy="85" r="53" fill="none" stroke="currentColor" opacity=".22"/>
 </g>
 <g fill="var(--shade)">
 <path fill="var(--shade)" stroke="var(--line, none)" stroke-opacity=".42" style="opacity:var(--opaque, .22)" d="M0 130L137 65 212 117 285 86 354 121 411 93 450 103 555 58 720 130V200H0Z"/>
 <path fill="var(--shade)" stroke="var(--line, none)" stroke-opacity=".85" style="opacity:var(--opaque, .55)" d="M0 142L70 122 163 75 188 91 206 95 226 112 239 114 278 138 314 126 345 143 443 101 460 104 514 67 538 91 553 93 610 133 720 105V196H0Z"/>
 </g>
 <path fill="var(--snow, currentColor)" stroke="var(--line, none)" opacity=".31" d="M103 106L163 75 188 91 206 95 226 112 193 100 203 112 173 91 179 102 161 82 143 104 151 88ZM392 124L443 101 460 104 514 67 538 91 553 93 588 119 548 100 551 107 523 89 516 77 487 121 497 95 465 116 476 104 451 112 443 108Z"/>
 <g fill="var(--shade)">
 <path fill="var(--shade)" stroke="var(--line, none)" stroke-opacity=".64" style="opacity:var(--opaque, .68)" d="M0 95L75 119 153 126 191 143 242 145 298 163 373 156 435 131 492 127 579 110 720 110V190H0Z"/>
 <g style="display:var(--silhouette, inline)">${bank(180, 52, false)}${bank(185, 55, true)}</g>
 </g>
 <path stroke="var(--line, none)" stroke-opacity=".6" d="M0 179.5H720"/>
 <rect y="180" width="720" height="70" fill="var(--lake-fill, url(#water))"/>
 <g stroke="currentColor">${reflections()}</g>
 <g fill="var(--shade)">
 <path stroke="var(--line, none)" d="M0 141L146 189 295 206 169 210 203 215 36 221 66 230 202 250H0ZM720 154L595 180 467 199 605 204 528 215 635 220 551 232 448 250H720Z"/>
 <g style="display:var(--silhouette, inline)">
 ${repeat(21, i => pine(i * 8, 199, 25 + random() * 52))}
 ${repeat(16, i => pine(600 + i * 8, 201, 32 + random() * 60))}
 ${pine(22, 227, 235)}${pine(70, 208, 156)}${pine(114, 199, 88)}
 ${pine(691, 239, 250)}${pine(644, 222, 160)}${pine(596, 206, 93)}
 </g>
 <g stroke="var(--line, none)" style="display:var(--trees, none)">${outlinePines()}</g>
 <path d="M465 198L507 182H568L611 195Z"/>
 <path stroke="var(--line, none)" d="M543 151V138H549V156Z"/>
 <path stroke="var(--line, none)" d="M501 183V161L535 140 569 161V186Z"/>
 </g>
 <path stroke="currentColor" stroke-width="1.7" fill="none" d="M493 164L535 139 575 164"/>
 <g fill="url(#lamp)">
   ${pulse(.2, .87, 4.1, 1)}
   <circle cx="520" cy="169" r="19"/><circle cx="553" cy="169" r="19"/>
 </g>
 <path fill="var(--window, currentColor)" stroke="var(--line, none)" d="M513 165h6v7h-6zM521 165h6v7h-6zM546 165h6v7h-6zM554 165h6v7h-6z"/>
 ${smoke()}
 </g>
 </g>
 <g id="lake-reveal" aria-hidden="true" pointer-events="none">
 <defs>
 <linearGradient id="lake-sweep" x1="-.48" x2="0" y1="0" y2="0">
   <stop stop-color="white"/><stop offset=".25" stop-color="white" stop-opacity=".88"/>
   <stop offset=".75" stop-color="white" stop-opacity=".12"/><stop offset="1" stop-color="white" stop-opacity="0"/>
 </linearGradient>
 <mask id="lake-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="250">
   <rect width="720" height="250" fill="url(#lake-sweep)"/>
 </mask>
 </defs>
 <g id="lake-reveal-layer" opacity="0" mask="url(#lake-mask)" class="pointer-events-none">
   <use href="#lake-art"/>
 </g>
 </g>
 `;
}
