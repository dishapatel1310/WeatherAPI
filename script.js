

const WMO = {
  0:'Clear sky', 1:'Mainly clear', 2:'Partly cloudy', 3:'Overcast',
  45:'Foggy', 48:'Icy fog',
  51:'Light drizzle', 53:'Drizzle', 55:'Heavy drizzle',
  61:'Light rain', 63:'Rain', 65:'Heavy rain',
  66:'Freezing rain', 67:'Heavy freezing rain',
  71:'Light snow', 73:'Snow', 75:'Heavy snow', 77:'Snow grains',
  80:'Light showers', 81:'Showers', 82:'Heavy showers',
  85:'Snow showers', 86:'Heavy snow showers',
  95:'Thunderstorm', 96:'Thunderstorm+hail', 99:'Heavy thunderstorm+hail'
};
const WMO_ICON = {
  0:'☀️', 1:'🌤️', 2:'⛅', 3:'☁️', 45:'🌫️', 48:'🌫️',
  51:'🌦️', 53:'🌦️', 55:'🌧️', 61:'🌧️', 63:'🌧️', 65:'🌧️',
  66:'🌨️', 67:'🌨️', 71:'❄️', 73:'❄️', 75:'❄️', 77:'🌨️',
  80:'🌦️', 81:'🌦️', 82:'⛈️', 85:'❄️', 86:'❄️',
  95:'⛈️', 96:'⛈️', 99:'⛈️'
};

function weatherIcon(code, isDay = true) {
  if (code === 0 || code === 1) return isDay ? '☀️' : '🌙';
  return WMO_ICON[code] || '🌡️';
}



async function geocode(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search`
            + `?name=${encodeURIComponent(city)}&count=1&language=en`;

  const response = await fetch(url);
  const data = await response.json();

  if (!data.results || !data.results.length) {
    throw new Error('City not found');
  }
  return data.results[0]; // { name, latitude, longitude, admin1, country_code }
}



async function fetchWeather(lat, lon) {
  const base = 'https://api.open-meteo.com/v1/forecast';

  const params = new URLSearchParams({
    latitude:  lat,
    longitude: lon,
    current:   [
      'temperature_2m', 'relative_humidity_2m', 'apparent_temperature',
      'is_day', 'weather_code', 'wind_speed_10m',
      'dew_point_2m', 'uv_index', 'visibility'
    ].join(','),
    hourly:        'temperature_2m,weather_code,is_day',
    daily:         'weather_code,temperature_2m_max,temperature_2m_min,uv_index_max',
    timezone:      'auto',
    forecast_days: '7'
  });

  const response = await fetch(`${base}?${params}`);
  const data = await response.json();

  
  return data;
}



async function fetchAIInsight(data, cityName) {
  const c = data.current;

  const prompt = `You are a friendly weather assistant. Given current weather for ${cityName}:
    Temp ${Math.round(c.temperature_2m)}°C, feels like ${Math.round(c.apparent_temperature)}°C,
    condition: ${WMO[c.weather_code] || 'Unknown'}, humidity: ${c.relative_humidity_2m}%,
    wind: ${Math.round(c.wind_speed_10m)} km/h, UV index: ${Math.round(c.uv_index || 0)},
    time of day: ${c.is_day ? 'daytime' : 'nighttime'}.
    Write 2-3 short sentences of practical, friendly advice — what to wear, activities to consider,
    any warnings. Be concise and specific. No generic filler. No markdown formatting.`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  const result = await response.json();
  return result.content?.[0]?.text || 'Stay prepared and enjoy your day!';
}


function generateStars() {
  const container = document.getElementById('stars');
  for (let i = 0; i < 80; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    s.style.cssText = `
      left:${Math.random()*100}%; top:${Math.random()*60}%;
      width:${Math.random()*2+1}px; height:${Math.random()*2+1}px;
      animation-delay:${Math.random()*3}s;
      animation-duration:${2+Math.random()*3}s`;
    container.appendChild(s);
  }
}

function generateClouds() {
  const container = document.getElementById('clouds');
  [30, 45, 60].forEach((dur, i) => {
    const c = document.createElement('div');
    c.className = 'cloud-shape';
    const h = 40 + Math.random() * 40;
    c.style.cssText = `
      width:${150+Math.random()*200}px; height:${h}px;
      top:${5+i*12}%; opacity:${0.04+Math.random()*0.04};
      animation-duration:${dur}s; animation-delay:-${Math.random()*30}s;`;
    container.appendChild(c);
  });
}

function setNightMode(isDay) {
  document.getElementById('app').classList.toggle('night', !isDay);
}



function renderUI(data, meta) {
  const c = data.current;
  const isDay = c.is_day === 1;
  setNightMode(isDay);

  // Header
  document.getElementById('cityName').textContent = meta.name;
  document.getElementById('countryTime').textContent =
    `${meta.admin1 || ''} ${meta.country_code ? ', ' + meta.country_code : ''}  •  `
    + new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });

  // Hero
  document.getElementById('bigIcon').textContent  = weatherIcon(c.weather_code, isDay);
  document.getElementById('tempHero').textContent = Math.round(c.temperature_2m) + '°';
  document.getElementById('feelsDesc').textContent= `Feels like ${Math.round(c.apparent_temperature)}°C`;
  document.getElementById('condText').textContent = WMO[c.weather_code] || 'Unknown';

  // Stat cards
  document.getElementById('sHumidity').textContent = c.relative_humidity_2m + '%';
  document.getElementById('sWind').textContent     = Math.round(c.wind_speed_10m) + ' km/h';
  const vis = c.visibility;
  document.getElementById('sVis').textContent      = vis ? (vis >= 1000 ? Math.round(vis/1000)+'km' : vis+'m') : '—';
  document.getElementById('sDew').textContent      = Math.round(c.dew_point_2m) + '°';

  // UV index
  const uv = Math.round(c.uv_index || 0);
  document.getElementById('uvVal').textContent     = uv;
  const pct = Math.min(uv / 12, 1) * 100;
  document.getElementById('uvMarker').style.marginLeft = `calc(${pct}% - 7px)`;

  // Hourly forecast — find current hour index then show next 24h
  const nowHour = new Date().getHours();
  let startIdx = data.hourly.time.findIndex(t =>
    new Date(t).getHours() === nowHour &&
    new Date(t).toDateString() === new Date().toDateString()
  );
  if (startIdx < 0) startIdx = 0;

  const scroll = document.getElementById('hourlyScroll');
  scroll.innerHTML = '';
  for (let i = startIdx; i < Math.min(startIdx + 24, data.hourly.time.length); i++) {
    const dt   = new Date(data.hourly.time[i]);
    const isNow = i === startIdx;
    const card  = document.createElement('div');
    card.className = 'hour-card' + (isNow ? ' now' : '');
    card.innerHTML = `
      <div class="hour-time">${isNow ? 'Now' : dt.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</div>
      <span class="hour-icon">${weatherIcon(data.hourly.weather_code[i], data.hourly.is_day?.[i] !== 0)}</span>
      <div class="hour-temp">${Math.round(data.hourly.temperature_2m[i])}°</div>`;
    scroll.appendChild(card);
  }

  // 7-day daily forecast
  const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const list  = document.getElementById('forecastList');
  list.innerHTML = '';
  data.daily.time.forEach((dateStr, i) => {
    const dt  = new Date(dateStr);
    const row = document.createElement('div');
    row.className = 'day-row';
    row.innerHTML = `
      <span class="day-name">${i === 0 ? 'Today' : DAYS[dt.getDay()]}</span>
      <span class="day-icon">${weatherIcon(data.daily.weather_code[i], true)}</span>
      <span class="day-desc">${WMO[data.daily.weather_code[i]] || ''}</span>
      <span class="day-range">
        ${Math.round(data.daily.temperature_2m_max[i])}°
        <span>${Math.round(data.daily.temperature_2m_min[i])}°</span>
      </span>`;
    list.appendChild(row);
  });
}


async function loadCity(cityName = null, lat = null, lon = null) {
  document.getElementById('loader').classList.remove('hidden');
  document.getElementById('main').style.display = 'none';
  document.getElementById('aiText').textContent = 'Analyzing conditions...';
  document.getElementById('aiText').classList.add('loading');

  try {
    let meta = {};

    if (cityName) {
    
      meta = await geocode(cityName);
      lat  = meta.latitude;
      lon  = meta.longitude;
    } else {
      // GPS coordinates provided directly (from browser geolocation)
      meta = { name:'Your Location', admin1:'', country_code:'' };
    }

    // Fetch full weather data
    const data = await fetchWeather(lat, lon);

    // Show UI
    document.getElementById('loader').classList.add('hidden');
    document.getElementById('main').style.display = 'block';
    renderUI(data, meta);

    // Load AI insight asynchronously (non-blocking)
    fetchAIInsight(data, meta.name)
      .then(text => {
        const el = document.getElementById('aiText');
        el.classList.remove('loading');
        el.textContent = text;
      })
      .catch(() => {
        const el = document.getElementById('aiText');
        el.classList.remove('loading');
        el.textContent = 'Stay prepared and enjoy your day!';
      });

  } catch (err) {
    document.getElementById('loader').classList.add('hidden');
    document.getElementById('main').style.display = 'block';
    document.getElementById('heroSection').innerHTML = `
      <div class="error-msg">
        <div class="e-icon">🌩️</div>
        <p>Couldn't load weather.<br>${err.message || 'Please try again.'}</p>
      </div>`;
  }
}


/* ============================================================
   INIT
============================================================ */
generateStars();
generateClouds();

// GPS button — asks browser for location, falls back to London
document.getElementById('locBtn').addEventListener('click', () => {
  if (!navigator.geolocation) { alert('Geolocation not supported'); return; }
  navigator.geolocation.getCurrentPosition(
    pos => loadCity(null, pos.coords.latitude, pos.coords.longitude),
    ()  => loadCity('London')
  );
});

// Search on Enter key
document.getElementById('searchInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const city = e.target.value.trim();
    if (city) loadCity(city);
  }
});

// Default city on page load
loadCity('Mumbai');
