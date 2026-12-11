export function renderUsefulInformation(root) {
  root.innerHTML = `<section class="useful-information">
    <h1>Useful information</h1>
    <div class="information-columns">
      <section class="panel" aria-labelledby="nz-help">
        <h2 id="nz-help">Getting help in New Zealand</h2>
        <div class="emergency-call">
          <h3>Police, fire or ambulance</h3>
          <a class="emergency-number" href="tel:111">Call 111</a>
          <p>In an emergency, call 111 and ask for the service you need. Tell the operator where you are and what has happened.</p>
          <a href="https://www.police.govt.nz/call-111" rel="noreferrer">NZ Police emergency guidance</a>
        </div>
        <div class="information-row">
          <h3>Non-emergency police</h3>
          <a href="tel:105">Call 105</a>
          <p>For police matters that do not need an immediate response. You can also <a href="https://www.police.govt.nz/use-105" rel="noreferrer">report online</a>.</p>
        </div>
        <div class="information-row">
          <h3>Healthline</h3>
          <a href="tel:0800611116">Call 0800 611 116</a>
          <p>Free health advice, 24 hours a day.</p>
        </div>
      </section>
      <section class="panel" aria-labelledby="local-conditions">
        <h2 id="local-conditions">Weather and tides</h2>
        <div class="information-row">
          <h3>Whangapar\u0101oa weather</h3>
          <p>MetService\u2019s North Shore forecast includes hourly predictions for the Whangapar\u0101oa weather station.</p>
          <a href="https://www.metservice.com/towns-cities/regions/auckland/locations/north-shore" rel="noreferrer">Open the MetService forecast</a>
        </div>
        <div class="information-row">
          <h3>Weiti River entrance tides</h3>
          <p>High and low tides on the southern side of the Whangapar\u0101oa Peninsula, from Toit\u016B Te Whenua Land Information New Zealand.</p>
          <ul>
            <li><a href="https://static.charts.linz.govt.nz/tide-tables/maj-ports/pdf/Weiti%20River%20Entrance%202026.pdf#page=12" rel="noreferrer">December 2026 tide table (PDF)</a></li>
            <li><a href="https://static.charts.linz.govt.nz/tide-tables/maj-ports/pdf/Weiti%20River%20Entrance%202027.pdf#page=1" rel="noreferrer">January 2027 tide table (PDF)</a></li>
          </ul>
        </div>
      </section>
    </div>
  </section>`;
}
