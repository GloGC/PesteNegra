/* ============================================
   Snow Map — Rutes comercials i mortalitat
   Mapa Leaflet inspirat en John Snow
   ============================================ */

async function initSnowMap() {
    const container = document.getElementById('snow-map');

    // Initialize Leaflet map
    const map = L.map(container, {
        center: [46, 10],
        zoom: 4,
        minZoom: 3,
        maxZoom: 7,
        zoomControl: true
    });

    // Tile layer — Stamen Watercolor for parchment feel, with labels overlay
    L.tileLayer('https://tiles.stadiamaps.com/tiles/stamen_watercolor/{z}/{x}/{y}.jpg', {
        attribution: '&copy; <a href="https://stamen.com">Stamen</a>',
        maxZoom: 16
    }).addTo(map);

    // Labels overlay
    L.tileLayer('https://tiles.stadiamaps.com/tiles/stamen_toner_labels/{z}/{x}/{y}{r}.png', {
        attribution: '',
        maxZoom: 16,
        opacity: 0.4
    }).addTo(map);

    // Load data
    const [citiesData, routesData] = await Promise.all([
        fetch('data/cities.json').then(r => r.json()),
        fetch('data/trade_routes.json').then(r => r.json())
    ]);

    const cities = citiesData.cities;
    const routes = routesData.routes;

    // Scales
    const mortalityColor = d3.scaleLinear()
        .domain([15, 30, 45, 60])
        .range(['#e6c87d', '#d4a02a', '#a83a1a', '#6b1010']);

    const mortalityRadius = d3.scaleSqrt()
        .domain([0, 60])
        .range([5, 30]);

    // Speed of arrival: earlier = more red
    const arrivalColor = d3.scaleLinear()
        .domain([1346, 1348, 1350, 1351.5])
        .range(['#6b1010', '#a83a1a', '#d4a02a', '#e6c87d']);

    // Route importance → width
    const routeWidth = { high: 3.5, medium: 2, low: 1.2 };
    const routeColor = { maritime: '#4a6fa5', river: '#5b8a72', land: '#8b7355' };
    const routeDash = { maritime: '8, 4', river: '5, 3', land: '3, 3' };

    // === CAPES ===

    // Trade routes layer
    const routeLines = [];
    const routesLayer = L.layerGroup();

    routes.forEach(route => {
        const latlngs = route.path.map(p => [p[1], p[0]]); // GeoJSON is [lon, lat]
        const line = L.polyline(latlngs, {
            color: routeColor[route.type],
            weight: routeWidth[route.importance],
            dashArray: routeDash[route.type],
            opacity: 0.7
        });

        line.bindPopup(`
            <strong style="font-family: 'Cinzel', serif; color: #8b2500;">${route.name}</strong><br>
            <span style="font-size: 0.9em; color: #4a3728;">
                Tipus: ${route.type === 'maritime' ? 'Marítima' : route.type === 'river' ? 'Fluvial' : 'Terrestre'}<br>
                Importància: ${route.importance === 'high' ? 'Alta' : route.importance === 'medium' ? 'Mitjana' : 'Baixa'}<br>
                <em>${route.description}</em>
            </span>
        `);

        routeLines.push(line);
        routesLayer.addLayer(line);
    });

    routesLayer.addTo(map);

    // Mortality circles layer
    const mortalityLayer = L.layerGroup();
    const mortalityMarkers = [];

    cities.forEach(city => {
        const radius = mortalityRadius(city.mortality_pct);
        const circle = L.circleMarker([city.lat, city.lon], {
            radius: radius,
            fillColor: mortalityColor(city.mortality_pct),
            fillOpacity: 0.7,
            color: '#2c1810',
            weight: 1
        });

        const arrivalTime = city.arrival_year + (city.arrival_month - 1) / 12;
        const months = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny',
                        'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'];

        circle.bindPopup(`
            <strong style="font-family: 'Cinzel', serif; color: #8b2500;">${city.city}</strong><br>
            <span style="font-size: 0.9em; color: #4a3728;">
                <strong>Mortalitat:</strong> ~${city.mortality_pct}%<br>
                <strong>Població abans:</strong> ${city.pop_before.toLocaleString()}<br>
                <strong>Morts est.:</strong> ~${Math.round(city.pop_before * city.mortality_pct / 100).toLocaleString()}<br>
                <strong>Arribada:</strong> ${months[city.arrival_month - 1]} ${city.arrival_year}<br>
                <strong>Connexions comercials:</strong> ${city.trade_connections}<br>
                <strong>Port:</strong> ${city.is_port ? 'Sí' : 'No'}
                ${city.survived ? `<br><br><strong style="color: #2a7a2a;">⛨ Supervivent</strong><br><em>${city.survival_reason}</em>` : ''}
            </span>
        `);

        mortalityMarkers.push(circle);
        mortalityLayer.addLayer(circle);
    });

    mortalityLayer.addTo(map);

    // Arrival speed layer (different coloring)
    const arrivalLayer = L.layerGroup();

    cities.forEach(city => {
        const arrivalTime = city.arrival_year + (city.arrival_month - 1) / 12;
        const circle = L.circleMarker([city.lat, city.lon], {
            radius: mortalityRadius(city.mortality_pct) * 0.6,
            fillColor: arrivalColor(arrivalTime),
            fillOpacity: 0.8,
            color: '#2c1810',
            weight: 0.5
        });

        arrivalLayer.addLayer(circle);
    });

    // Survivor markers layer
    const survivorLayer = L.layerGroup();

    cities.filter(c => c.survived).forEach(city => {
        const marker = L.marker([city.lat, city.lon], {
            icon: L.divIcon({
                className: 'survivor-icon',
                html: `<div style="
                    background: #2a7a2a;
                    color: white;
                    border-radius: 50%;
                    width: 22px;
                    height: 22px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 12px;
                    font-weight: bold;
                    border: 2px solid #f4e8d1;
                    box-shadow: 0 1px 4px rgba(0,0,0,0.3);
                ">⛨</div>`,
                iconSize: [22, 22],
                iconAnchor: [11, 11]
            })
        });

        marker.bindPopup(`
            <strong style="font-family: 'Cinzel', serif; color: #2a7a2a;">${city.city} — Supervivent</strong><br>
            <span style="font-size: 0.9em; color: #4a3728;">
                <strong>Mortalitat:</strong> només ~${city.mortality_pct}% (vs. 40-60% a altres ciutats)<br>
                <strong>Raó:</strong> ${city.survival_reason}
            </span>
        `);

        survivorLayer.addLayer(marker);
    });

    survivorLayer.addTo(map);

    // Correlation analysis layer — text annotation
    const correlationLayer = L.layerGroup();

    // Calculate correlation data
    const portCities = cities.filter(c => c.is_port && !c.survived);
    const inlandCities = cities.filter(c => !c.is_port && !c.survived);
    const avgPortMortality = portCities.reduce((s, c) => s + c.mortality_pct, 0) / portCities.length;
    const avgInlandMortality = inlandCities.reduce((s, c) => s + c.mortality_pct, 0) / inlandCities.length;

    const highConnCities = cities.filter(c => c.trade_connections >= 6 && !c.survived);
    const lowConnCities = cities.filter(c => c.trade_connections < 4 && !c.survived);
    const avgHighConn = highConnCities.reduce((s, c) => s + c.mortality_pct, 0) / highConnCities.length;
    const avgLowConn = lowConnCities.reduce((s, c) => s + c.mortality_pct, 0) / lowConnCities.length;

    // Add annotation box to map
    const infoControl = L.control({ position: 'bottomleft' });
    infoControl.onAdd = function () {
        const div = L.DomUtil.create('div', 'correlation-box');
        div.style.cssText = `
            background: rgba(244, 232, 209, 0.95);
            border: 1px solid #c4a96a;
            border-radius: 4px;
            padding: 10px 14px;
            font-family: 'Crimson Text', serif;
            font-size: 13px;
            color: #2c1810;
            max-width: 280px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        `;
        div.innerHTML = `
            <strong style="font-family: 'Cinzel', serif; font-size: 11px; letter-spacing: 0.05em;">ANÀLISI DE CORRELACIÓ</strong>
            <hr style="border: none; border-top: 1px solid #c4a96a; margin: 6px 0;">
            <strong>Ports vs. interior:</strong><br>
            Mortalitat mitjana als ports: <strong style="color: #8b2500;">${avgPortMortality.toFixed(0)}%</strong><br>
            Mortalitat mitjana a l'interior: <strong style="color: #d4a02a;">${avgInlandMortality.toFixed(0)}%</strong><br>
            <br>
            <strong>Alta vs. baixa connectivitat:</strong><br>
            Ciutats amb ≥6 connexions: <strong style="color: #8b2500;">${avgHighConn.toFixed(0)}%</strong><br>
            Ciutats amb <4 connexions: <strong style="color: #d4a02a;">${avgLowConn.toFixed(0)}%</strong><br>
            <hr style="border: none; border-top: 1px solid #c4a96a; margin: 6px 0;">
            <em style="font-size: 11px;">Les ciutats més connectades al comerç medieval van patir una mortalitat significativament major.</em>
        `;
        return div;
    };
    infoControl.addTo(map);

    // Controls
    ControlsManager.createToggle('snow-controls', [
        {
            id: 'routes',
            label: 'Rutes comercials',
            active: true,
            onChange: (val) => val ? map.addLayer(routesLayer) : map.removeLayer(routesLayer)
        },
        {
            id: 'mortality',
            label: 'Mortalitat per ciutat',
            active: true,
            onChange: (val) => val ? map.addLayer(mortalityLayer) : map.removeLayer(mortalityLayer)
        },
        {
            id: 'arrival',
            label: "Velocitat d'arribada",
            active: false,
            onChange: (val) => val ? map.addLayer(arrivalLayer) : map.removeLayer(arrivalLayer)
        },
        {
            id: 'survivors',
            label: 'Ciutats supervivents',
            active: true,
            onChange: (val) => val ? map.addLayer(survivorLayer) : map.removeLayer(survivorLayer)
        }
    ]);

    // Legend for Snow map
    const snowContainer = document.querySelector('#snow-container');
    ControlsManager.createLegend(snowContainer, [
        { gradient: ['#e6c87d', '#d4a02a', '#a83a1a', '#6b1010'], label: 'Mortalitat 15% → 60%' },
        { color: '#4a6fa5', label: 'Ruta marítima' },
        { color: '#5b8a72', label: 'Ruta fluvial' },
        { color: '#8b7355', label: 'Ruta terrestre' },
        { color: '#2a7a2a', label: 'Ciutat supervivent' }
    ]);
}
