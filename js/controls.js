/* ============================================
   Controls.js — Controles interactivos para los gráficos
   ============================================ */

const ControlsManager = {
    createToggle(containerId, options) {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';

        options.forEach(opt => {
            const group = document.createElement('div');
            group.className = 'control-group' + (opt.active ? ' active' : '');

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.id = `ctrl-${containerId}-${opt.id}`;
            checkbox.checked = opt.active !== false;

            const label = document.createElement('label');
            label.htmlFor = checkbox.id;
            label.textContent = opt.label;

            checkbox.addEventListener('change', () => {
                group.classList.toggle('active', checkbox.checked);
                if (opt.onChange) opt.onChange(checkbox.checked);
            });

            group.addEventListener('click', (e) => {
                if (e.target !== checkbox) {
                    checkbox.checked = !checkbox.checked;
                    checkbox.dispatchEvent(new Event('change'));
                }
            });

            group.appendChild(checkbox);
            group.appendChild(label);
            container.appendChild(group);
        });
    },

    createSlider(containerId, { min, max, value, step, label, onChange, onPlay }) {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';

        const wrapper = document.createElement('div');
        wrapper.className = 'slider-container';

        const playBtn = document.createElement('button');
        playBtn.className = 'slider-play-btn';
        playBtn.textContent = '▶ Reproduir';
        let playing = false;
        let playInterval = null;

        const labelEl = document.createElement('span');
        labelEl.className = 'slider-label';
        labelEl.textContent = label ? label(value) : value;

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = min;
        slider.max = max;
        slider.value = value;
        slider.step = step || 1;

        slider.addEventListener('input', () => {
            const val = parseFloat(slider.value);
            labelEl.textContent = label ? label(val) : val;
            if (onChange) onChange(val);
        });

        playBtn.addEventListener('click', () => {
            if (playing) {
                clearInterval(playInterval);
                playBtn.textContent = '▶ Reproduir';
                playing = false;
            } else {
                playing = true;
                playBtn.textContent = '⏸ Pausa';
                // Reset if at end
                if (parseFloat(slider.value) >= max) {
                    slider.value = min;
                    slider.dispatchEvent(new Event('input'));
                }
                playInterval = setInterval(() => {
                    const current = parseFloat(slider.value);
                    const next = current + (step || 1);
                    if (next > max) {
                        clearInterval(playInterval);
                        playBtn.textContent = '▶ Reproduir';
                        playing = false;
                        return;
                    }
                    slider.value = next;
                    slider.dispatchEvent(new Event('input'));
                }, 800);
            }
        });

        wrapper.appendChild(playBtn);
        wrapper.appendChild(labelEl);
        wrapper.appendChild(slider);
        container.appendChild(wrapper);

        return { slider, labelEl };
    },

    createLegend(container, items) {
        const legend = document.createElement('div');
        legend.className = 'legend';

        items.forEach(item => {
            const el = document.createElement('div');
            el.className = 'legend-item';

            if (item.gradient) {
                const grad = document.createElement('div');
                grad.className = 'legend-gradient';
                grad.style.background = `linear-gradient(to right, ${item.gradient.join(', ')})`;
                el.appendChild(grad);
            } else if (item.color) {
                const swatch = document.createElement('div');
                swatch.className = 'legend-color';
                swatch.style.background = item.color;
                el.appendChild(swatch);
            }

            const text = document.createElement('span');
            text.textContent = item.label;
            el.appendChild(text);

            legend.appendChild(el);
        });

        container.appendChild(legend);
    }
};
