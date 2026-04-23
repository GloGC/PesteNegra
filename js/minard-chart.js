/* ============================================
   Minard Chart — Avance de la Peste Negra
   Ribbon de gruix variable estil Minard (1869)
   Rutes explícites + gràfic de morts per any
   ============================================ */

async function initMinardChart() {
    const container = document.getElementById('minard-chart');
    const totalW = container.clientWidth;
    const totalH = container.clientHeight;

    const MAP_H   = Math.round(totalH * 0.68);
    const CHART_H = totalH - MAP_H;

    // Rutas explícitas en ordre cronològic de propagació
    // Width del ribbon = sqrt(morts estimades) per segment
    const ROUTES = [
        // Ruta principal: Est → Mediterrani Occidental
        { id: 'main', cities: ['Caffa','Constantinoble','Messina','Catania','Nàpols','Roma','Pisa','Florència','Gènova','Marsella','Avinyó','Barcelona','Tolosa','Bordeus','Lisboa'] },
        // Ruta Adriàtica / Nord Itàlia
        { id: 'adriatic', cities: ['Messina','Dubrovnik','Venècia','Milà'] },
        // Ruta Atlàntica cap al nord
        { id: 'atlantic', cities: ['Bordeus','Bristol','Dublín','Londres'] },
        // Ruta interior: França → Alemanya
        { id: 'north', cities: ['París','Estrasburg'] },
        // Ruta Mediterrani oriental → Egipte
        { id: 'east', cities: ['Constantinoble','Alexandria'] },
        // Sevilla branch
        { id: 'south', cities: ['Lisboa','Sevilla'] },
        // Saragossa / Espanya interior
        { id: 'spain', cities: ['Barcelona','Saragossa','València'] }
    ];

    const [plagueData, timelineData] = await Promise.all([
        fetch('data/plague_spread.json').then(r => r.json()),
        fetch('data/timeline.json').then(r => r.json())
    ]);

    const outbreaks = plagueData.outbreaks;

    // Índex de ciutats per nom
    const cityMap = {};
    outbreaks.forEach(o => { cityMap[o.city] = o; });

    // Morts estimades per ponderar l'amplada del ribbon
    const deathsScale = d3.scaleSqrt()
        .domain([0, 75000])
        .range([3, 28]);

    // Color per any (com Minard: beix clar → marró fosc)
    const colorScale = d3.scaleLinear()
        .domain([1346, 1347, 1348, 1349, 1350, 1351])
        .range(['#e8d5a3','#d4a02a','#c4712a','#a83a1a','#8b1a1a','#4a0e0e']);

    const projection = d3.geoMercator()
        .center([12, 46])
        .scale(Math.min(totalW * 0.50, MAP_H * 1.0))
        .translate([totalW / 2, MAP_H / 2]);

    const path = d3.geoPath().projection(projection);

    // ── SVG principal (mapa)
    const svg = d3.select(container)
        .append('svg')
        .attr('width', totalW)
        .attr('height', MAP_H)
        .style('display', 'block');

    const defs = svg.append('defs');
    // Marcador de fletxa per a les branques
    defs.append('marker')
        .attr('id', 'minard-arrow')
        .attr('viewBox', '0 0 8 8')
        .attr('refX', 6).attr('refY', 4)
        .attr('markerWidth', 4).attr('markerHeight', 4)
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M 0 1 L 7 4 L 0 7 Z')
        .attr('fill', '#2c1810').attr('opacity', 0.6);

    // Mapa base
    let europeGeo;
    try {
        europeGeo = await fetch('https://raw.githubusercontent.com/leakyMirror/map-of-europe/master/GeoJSON/europe.geojson').then(r => r.json());
    } catch(e) { europeGeo = null; }

    if (europeGeo) {
        svg.append('g').attr('class', 'countries')
            .selectAll('path').data(europeGeo.features).join('path')
            .attr('d', path)
            .attr('fill', '#ede0c4')
            .attr('stroke', '#c4a96a').attr('stroke-width', 0.6)
            .attr('opacity', 0.75);
    }

    // Rius / mar (rectangle de fons)
    svg.append('rect')
        .attr('x', 0).attr('y', 0)
        .attr('width', totalW).attr('height', MAP_H)
        .attr('fill', 'none')
        .attr('stroke', '#b8a070').attr('stroke-width', 1)
        .lower();

    // ── Grups de dibuix
    const ribbonGroup = svg.append('g').attr('class', 'ribbons');
    const labelGroup  = svg.append('g').attr('class', 'ribbon-labels');
    const nodeGroup   = svg.append('g').attr('class', 'city-nodes');
    const tooltip     = document.getElementById('minard-tooltip');

    // ── Precomputar segments de ribbon per ruta
    function buildSegments(route, visibleCities) {
        const segs = [];
        for (let i = 0; i < route.cities.length - 1; i++) {
            const a = cityMap[route.cities[i]];
            const b = cityMap[route.cities[i + 1]];
            if (!a || !b) continue;
            if (!visibleCities.has(a.city) || !visibleCities.has(b.city)) continue;

            const [x1, y1] = projection([a.lon, a.lat]);
            const [x2, y2] = projection([b.lon, b.lat]);
            const dist = Math.hypot(x2 - x1, y2 - y1);
            if (dist < 3 || dist > totalW * 0.55) continue;

            const deathsA = a.population_est * a.mortality_pct / 100;
            const deathsB = b.population_est * b.mortality_pct / 100;
            const wA = deathsScale(deathsA);
            const wB = deathsScale(deathsB);

            // Vector perpendicular
            const dx = (x2 - x1) / dist;
            const dy = (y2 - y1) / dist;
            const px = -dy, py = dx;

            // Quadrilàter del ribbon
            const pts = [
                [x1 + px * wA, y1 + py * wA],
                [x1 - px * wA, y1 - py * wA],
                [x2 - px * wB, y2 - py * wB],
                [x2 + px * wB, y2 + py * wB],
            ].map(p => p.join(',')).join(' ');

            // Fletxa al 70% del segment
            const ax = x1 + dx * dist * 0.7;
            const ay = y1 + dy * dist * 0.7;
            const ax2 = x1 + dx * dist * 0.88;
            const ay2 = y1 + dy * dist * 0.88;

            segs.push({
                pts, ax, ay, ax2, ay2,
                color: colorScale(b.year),
                time: b.year + (b.month - 1) / 12,
                cx: (x1 + x2) / 2, cy: (y1 + y2) / 2,
                cityA: a, cityB: b,
                x2, y2, wB
            });
        }
        return segs;
    }

    // Precalcular tots els noms de ciutats visibles per temps
    const sorted = [...outbreaks].sort((a, b) =>
        (a.year + (a.month - 1) / 12) - (b.year + (b.month - 1) / 12)
    );
    sorted.forEach(o => { o.time = o.year + (o.month - 1) / 12; });

    // ── Gràfic de morts per any (estil "Tableau graphique" de Minard)
    const chartSvg = d3.select(container)
        .append('svg')
        .attr('width', totalW)
        .attr('height', CHART_H)
        .style('display', 'block')
        .style('background', '#f4e8d1')
        .style('border-top', '1px solid #b8a070');

    const deathsByYear = {};
    outbreaks.forEach(o => {
        const d = Math.round(o.population_est * o.mortality_pct / 100);
        deathsByYear[o.year] = (deathsByYear[o.year] || 0) + d;
    });
    const years = [1346, 1347, 1348, 1349, 1350, 1351];
    const maxDeaths = d3.max(years, y => deathsByYear[y] || 0);

    const cMargin = { top: 8, right: 30, bottom: 24, left: 60 };
    const cW = totalW - cMargin.left - cMargin.right;
    const cH = CHART_H - cMargin.top - cMargin.bottom;

    const xScale = d3.scaleBand().domain(years.map(String))
        .range([0, cW]).padding(0.25);
    const yScale = d3.scaleLinear().domain([0, maxDeaths * 1.1])
        .range([cH, 0]);

    const cg = chartSvg.append('g')
        .attr('transform', `translate(${cMargin.left},${cMargin.top})`);

    // Títol gràfic
    cg.append('text')
        .attr('x', cW / 2).attr('y', -1)
        .attr('text-anchor', 'middle')
        .attr('font-family', "'Cinzel', serif")
        .attr('font-size', '9px').attr('fill', '#4a3728')
        .text('TABLEAU — Morts estimades per any (milers de persones)');

    // Eix X
    cg.append('g').attr('transform', `translate(0,${cH})`)
        .call(d3.axisBottom(xScale).tickSize(2))
        .selectAll('text').attr('font-family', "'Crimson Text', serif")
        .attr('font-size', '9px');

    // Eix Y
    cg.append('g')
        .call(d3.axisLeft(yScale).ticks(3)
            .tickFormat(d => d >= 1000 ? (d/1000).toFixed(0)+'k' : d)
            .tickSize(2))
        .selectAll('text').attr('font-family', "'Crimson Text', serif")
        .attr('font-size', '9px');

    // Barres (s'actualitzen amb el slider)
    const bars = cg.selectAll('rect.bar')
        .data(years)
        .join('rect')
        .attr('class', 'bar')
        .attr('x', y => xScale(String(y)))
        .attr('width', xScale.bandwidth())
        .attr('y', cH)
        .attr('height', 0)
        .attr('fill', y => colorScale(y))
        .attr('opacity', 0.85);

    // ── Panel d'esdeveniments
    const evPanel = svg.append('g')
        .attr('transform', `translate(${totalW - 290}, 12)`);
    const evBg = evPanel.append('rect')
        .attr('width', 272).attr('height', 72).attr('rx', 2)
        .attr('fill', 'rgba(244,232,209,0.94)')
        .attr('stroke', '#c4a96a').attr('stroke-width', 1)
        .attr('opacity', 0);
    const evTitle = evPanel.append('text')
        .attr('x', 10).attr('y', 18)
        .attr('font-family', "'Cinzel', serif")
        .attr('font-size', '10px').attr('font-weight', '700')
        .attr('fill', '#8b2500');
    const evDesc = evPanel.append('foreignObject')
        .attr('x', 10).attr('y', 22)
        .attr('width', 252).attr('height', 50)
        .append('xhtml:div')
        .style('font-family', "'Crimson Text', serif")
        .style('font-size', '10px').style('color', '#4a3728')
        .style('line-height', '1.35');

    // State
    let currentTime = 1346;
    let showLabels = true;
    let showTimeline = true;

    function updateEvent(time) {
        let closest = null, minD = Infinity;
        timelineData.events.forEach(ev => {
            const d = Math.abs(ev.year + (ev.month - 1) / 12 - time);
            if (d < minD && d < 0.3) { minD = d; closest = ev; }
        });
        if (closest && showTimeline) {
            evBg.attr('opacity', 1);
            evTitle.text(closest.title);
            evDesc.text(closest.description);
        } else {
            evBg.attr('opacity', 0);
            evTitle.text('');
            evDesc.text('');
        }
    }

    function render(time) {
        currentTime = time;
        const visSet = new Set(sorted.filter(o => o.time <= time).map(o => o.city));

        // ── Construir segments visibles de totes les rutes
        const allSegs = ROUTES.flatMap(r => buildSegments(r, visSet));

        // ── Ribbons
        const ribbons = ribbonGroup.selectAll('polygon.seg')
            .data(allSegs, (d, i) => i);

        ribbons.enter()
            .append('polygon').attr('class', 'seg')
            .attr('points', d => d.pts)
            .attr('fill', d => d.color)
            .attr('stroke', d => d3.color(d.color).darker(0.5))
            .attr('stroke-width', 0.4)
            .attr('opacity', 0)
            .transition().duration(500)
            .attr('opacity', 0.78);

        ribbons.attr('points', d => d.pts).attr('fill', d => d.color);
        ribbons.exit().remove();

        // ── Fletxes direccionals (línia al centre del ribbon)
        const arrs = ribbonGroup.selectAll('line.arr')
            .data(allSegs, (d, i) => i);

        arrs.enter()
            .append('line').attr('class', 'arr')
            .attr('x1', d => d.ax).attr('y1', d => d.ay)
            .attr('x2', d => d.ax2).attr('y2', d => d.ay2)
            .attr('stroke', '#2c1810').attr('stroke-width', 1)
            .attr('marker-end', 'url(#minard-arrow)')
            .attr('opacity', 0)
            .transition().duration(500).attr('opacity', 0.5);

        arrs.exit().remove();

        // ── Nodes de ciutats (petits, discrets — el ribbon és el protagonista)
        const visArr = sorted.filter(o => o.time <= time);
        const nodes = nodeGroup.selectAll('circle.city-node')
            .data(visArr, d => d.city);

        nodes.enter()
            .append('circle').attr('class', 'city-node')
            .attr('cx', d => projection([d.lon, d.lat])[0])
            .attr('cy', d => projection([d.lon, d.lat])[1])
            .attr('r', 0)
            .attr('fill', '#2c1810')
            .attr('stroke', '#f4e8d1').attr('stroke-width', 0.8)
            .attr('cursor', 'pointer')
            .on('mouseover', function(event, d) {
                d3.select(this).attr('r', 5);
                const months = ['Gen','Feb','Mar','Abr','Mai','Jun','Jul','Ago','Set','Oct','Nov','Des'];
                const deaths = Math.round(d.population_est * d.mortality_pct / 100).toLocaleString();
                tooltip.innerHTML = `
                    <div class="tooltip-title">${d.city} (${d.country})</div>
                    <div class="tooltip-detail">
                        <strong>Arribada:</strong> ${months[d.month-1]} ${d.year}<br>
                        <strong>Mortalitat:</strong> ~${d.mortality_pct}%<br>
                        <strong>Morts est.:</strong> ~${deaths}<br>
                        ${d.notes ? `<em>${d.notes}</em>` : ''}
                    </div>`;
                tooltip.classList.add('visible');
            })
            .on('mousemove', function(event) {
                tooltip.style.left = (event.clientX + 15) + 'px';
                tooltip.style.top = (event.clientY - 10) + 'px';
            })
            .on('mouseout', function(event, d) {
                d3.select(this).attr('r', 3.5);
                tooltip.classList.remove('visible');
            })
            .transition().duration(400).attr('r', 3.5);

        nodes.exit().transition().duration(200).attr('r', 0).remove();

        // ── Etiquetes (al damunt dels nodes, lletra petita estil Minard)
        const labels = labelGroup.selectAll('text.city-lbl')
            .data(showLabels ? visArr : [], d => d.city);

        labels.enter()
            .append('text').attr('class', 'city-lbl')
            .attr('x', d => projection([d.lon, d.lat])[0] + 4)
            .attr('y', d => projection([d.lon, d.lat])[1] - 4)
            .attr('font-family', "'Crimson Text', serif")
            .attr('font-size', '8px').attr('fill', '#2c1810')
            .attr('opacity', 0)
            .text(d => d.city.toUpperCase())
            .transition().duration(400).attr('opacity', 0.85);

        labels.exit().remove();

        // ── Actualitzar barres del tableau inferior
        bars.transition().duration(400)
            .attr('y', y => {
                const t = y + 1;   // visible from the year that has passed
                return time >= y ? yScale(deathsByYear[y] || 0) : cH;
            })
            .attr('height', y => {
                return time >= y ? cH - yScale(deathsByYear[y] || 0) : 0;
            });

        updateEvent(time);
    }

    render(1346);

    // ── Controls
    ControlsManager.createToggle('minard-controls', [
        { id: 'labels', label: 'Noms de ciutats', active: true,
          onChange: v => { showLabels = v; render(currentTime); } },
        { id: 'timeline', label: 'Esdeveniments històrics', active: true,
          onChange: v => { showTimeline = v; render(currentTime); } }
    ]);

    const months = ['Gen','Feb','Mar','Abr','Mai','Jun','Jul','Ago','Set','Oct','Nov','Des'];
    ControlsManager.createSlider('minard-timeline-slider', {
        min: 1346, max: 1351.5, value: 1346, step: 0.083,
        label: val => {
            const y = Math.floor(val);
            const mi = Math.min(Math.round((val - y) * 12), 11);
            return `${months[mi]} ${y}`;
        },
        onChange: val => render(val)
    });

    // Llegenda
    const chartContainer = document.querySelector('#minard-container');
    ControlsManager.createLegend(chartContainer, [
        { gradient: ['#e8d5a3','#d4a02a','#c4712a','#a83a1a','#4a0e0e'], label: '1346 → 1351' },
        { color: '#a83a1a', label: 'Amplada ribbon ∝ morts estimades' },
    ]);
}
