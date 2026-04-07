/* ============================================
   Minard Chart — Avance de la Peste Negra
   Mapa D3 con flujo animado estilo Minard
   ============================================ */

async function initMinardChart() {
    const container = document.getElementById('minard-chart');
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Load data
    const [plagueData, timelineData] = await Promise.all([
        fetch('data/plague_spread.json').then(r => r.json()),
        fetch('data/timeline.json').then(r => r.json())
    ]);

    const outbreaks = plagueData.outbreaks;

    // Color scale: year → color (warm to dark)
    const colorScale = d3.scaleLinear()
        .domain([1346, 1347, 1348, 1349, 1350, 1351])
        .range(['#e6c87d', '#d4a02a', '#c4712a', '#a83a1a', '#8b1a1a', '#4a0e0e']);

    // Mortality → radius
    const radiusScale = d3.scaleSqrt()
        .domain([0, 60])
        .range([4, 35]);

    // Population → stroke width
    const popScale = d3.scaleSqrt()
        .domain([0, 200000])
        .range([0.5, 3]);

    // Projection — Europe + Mediterranean + Near East
    const projection = d3.geoMercator()
        .center([14, 46])
        .scale(Math.min(width * 0.48, height * 0.95))
        .translate([width / 2, height / 2]);

    const path = d3.geoPath().projection(projection);

    // SVG
    const svg = d3.select(container)
        .append('svg')
        .attr('width', width)
        .attr('height', height);

    // Load Europe GeoJSON (Natural Earth simplified)
    let europeGeo;
    try {
        europeGeo = await fetch('https://raw.githubusercontent.com/leakyMirror/map-of-europe/master/GeoJSON/europe.geojson').then(r => r.json());
    } catch (e) {
        // Fallback: draw without borders
        europeGeo = null;
    }

    // Draw map background
    if (europeGeo) {
        svg.append('g')
            .attr('class', 'countries')
            .selectAll('path')
            .data(europeGeo.features)
            .join('path')
            .attr('d', path)
            .attr('fill', '#e8d5b4')
            .attr('stroke', '#c4a96a')
            .attr('stroke-width', 0.5)
            .attr('opacity', 0.7);
    }

    // Connection lines group
    const linesGroup = svg.append('g').attr('class', 'spread-lines');

    // Outbreak circles group
    const circlesGroup = svg.append('g').attr('class', 'outbreak-circles');

    // Labels group
    const labelsGroup = svg.append('g').attr('class', 'city-labels');

    // Tooltip
    const tooltip = document.getElementById('minard-tooltip');

    // Sort outbreaks chronologically
    const sorted = [...outbreaks].sort((a, b) => {
        const ta = a.year + (a.month - 1) / 12;
        const tb = b.year + (b.month - 1) / 12;
        return ta - tb;
    });

    // Pre-compute time values
    sorted.forEach(o => {
        o.time = o.year + (o.month - 1) / 12;
    });

    // Draw spread lines (connections between sequential outbreaks)
    const spreadPaths = [];
    for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1];
        const curr = sorted[i];
        const [x1, y1] = projection([prev.lon, prev.lat]);
        const [x2, y2] = projection([curr.lon, curr.lat]);
        const dist = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);

        // Only connect nearby outbreaks (not across the whole map)
        if (dist < width * 0.3) {
            spreadPaths.push({
                x1, y1, x2, y2,
                time: curr.time,
                mortality: curr.mortality_pct,
                population: curr.population_est
            });
        }
    }

    // State
    let currentTime = 1346;
    let showLabels = true;
    let showMortality = true;
    let showTimeline = true;

    // Event info panel
    const eventPanel = svg.append('g')
        .attr('class', 'event-panel')
        .attr('transform', `translate(${width - 280}, 20)`);

    const eventBg = eventPanel.append('rect')
        .attr('width', 260)
        .attr('height', 80)
        .attr('rx', 3)
        .attr('fill', 'rgba(244, 232, 209, 0.92)')
        .attr('stroke', '#c4a96a')
        .attr('stroke-width', 1)
        .attr('opacity', 0);

    const eventTitle = eventPanel.append('text')
        .attr('x', 12)
        .attr('y', 22)
        .attr('font-family', "'Cinzel', serif")
        .attr('font-size', '11px')
        .attr('font-weight', '700')
        .attr('fill', '#8b2500');

    const eventDesc = eventPanel.append('foreignObject')
        .attr('x', 12)
        .attr('y', 28)
        .attr('width', 236)
        .attr('height', 50);

    const eventDescDiv = eventDesc.append('xhtml:div')
        .style('font-family', "'Crimson Text', serif")
        .style('font-size', '11px')
        .style('color', '#4a3728')
        .style('line-height', '1.4');

    function updateEvent(time) {
        const year = Math.floor(time);
        const month = Math.round((time - year) * 12) + 1;

        // Find closest event
        let closest = null;
        let minDist = Infinity;
        timelineData.events.forEach(ev => {
            const evTime = ev.year + (ev.month - 1) / 12;
            const dist = Math.abs(evTime - time);
            if (dist < minDist && dist < 0.25) {
                minDist = dist;
                closest = ev;
            }
        });

        if (closest && showTimeline) {
            eventBg.attr('opacity', 1);
            eventTitle.text(closest.title);
            eventDescDiv.text(closest.description);
        } else {
            eventBg.attr('opacity', 0);
            eventTitle.text('');
            eventDescDiv.text('');
        }
    }

    function render(time) {
        currentTime = time;

        // Filter visible outbreaks
        const visible = sorted.filter(o => o.time <= time);

        // Lines
        const visibleLines = spreadPaths.filter(l => l.time <= time);
        const lines = linesGroup.selectAll('line')
            .data(visibleLines, (d, i) => i);

        lines.enter()
            .append('line')
            .attr('x1', d => d.x1)
            .attr('y1', d => d.y1)
            .attr('x2', d => d.x2)
            .attr('y2', d => d.y2)
            .attr('stroke', d => colorScale(Math.floor(d.time)))
            .attr('stroke-width', d => popScale(d.population))
            .attr('opacity', 0)
            .transition()
            .duration(300)
            .attr('opacity', 0.4);

        lines.exit().remove();

        // Circles
        const circles = circlesGroup.selectAll('circle')
            .data(visible, d => d.city);

        circles.enter()
            .append('circle')
            .attr('cx', d => projection([d.lon, d.lat])[0])
            .attr('cy', d => projection([d.lon, d.lat])[1])
            .attr('r', 0)
            .attr('fill', d => colorScale(d.year))
            .attr('stroke', '#2c1810')
            .attr('stroke-width', 0.5)
            .attr('opacity', 0.85)
            .attr('cursor', 'pointer')
            .on('mouseover', function (event, d) {
                d3.select(this).attr('stroke-width', 2).attr('opacity', 1);
                const months = ['Gen', 'Feb', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Des'];
                tooltip.innerHTML = `
                    <div class="tooltip-title">${d.city} (${d.country})</div>
                    <div class="tooltip-detail">
                        <strong>Arribada:</strong> ${months[d.month - 1]} ${d.year}<br>
                        <strong>Mortalitat:</strong> ~${d.mortality_pct}%<br>
                        <strong>Població est.:</strong> ${d.population_est.toLocaleString()}<br>
                        ${d.notes ? `<em>${d.notes}</em>` : ''}
                    </div>
                `;
                tooltip.classList.add('visible');
            })
            .on('mousemove', function (event) {
                tooltip.style.left = (event.clientX + 15) + 'px';
                tooltip.style.top = (event.clientY - 10) + 'px';
            })
            .on('mouseout', function () {
                d3.select(this).attr('stroke-width', 0.5).attr('opacity', 0.85);
                tooltip.classList.remove('visible');
            })
            .transition()
            .duration(500)
            .attr('r', d => showMortality ? radiusScale(d.mortality_pct) : 6);

        circles
            .transition()
            .duration(300)
            .attr('r', d => showMortality ? radiusScale(d.mortality_pct) : 6)
            .attr('fill', d => colorScale(d.year));

        circles.exit()
            .transition()
            .duration(200)
            .attr('r', 0)
            .remove();

        // Labels
        const labels = labelsGroup.selectAll('text')
            .data(showLabels ? visible : [], d => d.city);

        labels.enter()
            .append('text')
            .attr('x', d => projection([d.lon, d.lat])[0])
            .attr('y', d => projection([d.lon, d.lat])[1] - radiusScale(d.mortality_pct) - 4)
            .attr('text-anchor', 'middle')
            .attr('font-family', "'Cinzel', serif")
            .attr('font-size', '9px')
            .attr('font-weight', '600')
            .attr('fill', '#2c1810')
            .attr('opacity', 0)
            .text(d => d.city)
            .transition()
            .duration(400)
            .attr('opacity', 0.8);

        labels.attr('y', d => projection([d.lon, d.lat])[1] - (showMortality ? radiusScale(d.mortality_pct) : 6) - 4);

        labels.exit().remove();

        // Update event panel
        updateEvent(time);
    }

    // Initial render
    render(1346);

    // Controls
    ControlsManager.createToggle('minard-controls', [
        {
            id: 'mortality',
            label: 'Mida per mortalitat',
            active: true,
            onChange: (val) => { showMortality = val; render(currentTime); }
        },
        {
            id: 'labels',
            label: 'Noms de ciutats',
            active: true,
            onChange: (val) => { showLabels = val; render(currentTime); }
        },
        {
            id: 'timeline',
            label: 'Esdeveniments històrics',
            active: true,
            onChange: (val) => { showTimeline = val; render(currentTime); }
        }
    ]);

    // Timeline slider (1346.0 to 1351.5, step 0.08 ≈ 1 month)
    const months = ['Gen', 'Feb', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Des'];
    ControlsManager.createSlider('minard-timeline-slider', {
        min: 1346,
        max: 1351.5,
        value: 1346,
        step: 0.083,
        label: (val) => {
            const year = Math.floor(val);
            const monthIdx = Math.round((val - year) * 12);
            return `${months[Math.min(monthIdx, 11)]} ${year}`;
        },
        onChange: (val) => render(val)
    });

    // Legend
    const chartContainer = document.querySelector('#minard-container');
    ControlsManager.createLegend(chartContainer, [
        { gradient: ['#e6c87d', '#d4a02a', '#c4712a', '#a83a1a', '#4a0e0e'], label: '1346 → 1351' },
        { color: '#a83a1a', label: 'Mortalitat alta (>40%)' },
        { color: '#e6c87d', label: 'Mortalitat moderada (<30%)' }
    ]);
}
