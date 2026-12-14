export function renderUsefulInformation(root, ctx) {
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
          <h3>Retreat organizers</h3>
          <p>If you need help, you can call either of us at any time. We\u2019re available by phone, WhatsApp or Signal.</p>
          <ul data-contacts></ul>
          <p data-contact-status role="status">Loading phone numbers\u2026</p>
          <button type="button" class="btn" data-retry-contacts hidden>Retry phone numbers</button>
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
      <section class="panel" aria-labelledby="retreat-resources">
        <h2 id="retreat-resources">Retreat resources</h2>
        <div class="information-row">
          <h3><a href="./setup.html">Device setup guide</a></h3>
          <p>Install the app and set up notifications and roster reminders.</p>
        </div>
        <div class="information-row">
          <h3><a href="#recipes">Recipes</a></h3>
          <p>Find and share recipe links for retreat meals.</p>
        </div>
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
        <div class="information-row">
          <a href="https://thepheephee.github.io/FireKasinaTheGame/" rel="noreferrer">Play the Fire Kasina Game</a>
        </div>
      </section>
    </div>
  </section>`;
  const list = root.querySelector("[data-contacts]");
  const status = root.querySelector("[data-contact-status]");
  const retry = root.querySelector("[data-retry-contacts]");
  const active = () => list.isConnected && ctx.isCurrent();
  async function loadContacts() {
    retry.hidden = true;
    status.textContent = "Loading phone numbers\u2026";
    try {
      const result = await ctx.api("/api/organizer-contacts");
      if (!active()) return;
      if (result.user !== ctx.user || !Array.isArray(result.contacts) || !result.contacts.length) throw new Error();
      const items = result.contacts.map(({ name, phone }) => {
        const number = phone.replace(/\s/g, "");
        if (!/^\+[1-9]\d{5,14}$/.test(number)) throw new Error();
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = "tel:" + number;
        link.textContent = name + " \xB7 " + phone;
        item.append(link);
        return item;
      });
      list.replaceChildren(...items);
      status.textContent = "";
      status.hidden = true;
    } catch {
      if (!active()) return;
      status.textContent = "Couldn\u2019t load the organizers\u2019 phone numbers.";
      retry.hidden = false;
    }
  }
  retry.onclick = loadContacts;
  loadContacts();
}
