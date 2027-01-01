const assert = require("node:assert/strict");
// Unchanged saved bytes: never generate historical fixtures with the current writer.
const v1 = '{"version":1,"rows":[[20453,{"period":true}],[20454,{"when":"Evening","period":false,"mood":["Low","Calm"],"pain":"None"}]]}';
const v2 = '{"version":2,"rows":[[20453,{"period":true}],[20454,{"when":"Evening","period":false,"mood":["Low","Calm"],"pain":"None"}],[20455,{"potential":true}],[20456,{"when":"Afternoon","period":false,"mood":["Happy","Tense"],"pain":null,"potential":true}]]}';
const v3 = '{"version":3,"rows":[[20454,{"when":"Evening","period":false,"mood":["Anxious","Irritable"],"pain":"None","symptoms":["Fatigue","Nausea","Bloating"]}],[20455,{"when":null,"period":false,"mood":[],"pain":null,"symptoms":["Fatigue"]}]]}';
const v4 = '{"version":4,"rows":[[20454,{"when":"Evening","period":true,"mood":["Calm","Low"],"pain":"Mild","symptoms":["Fatigue"],"firstDay":true,"noticed":"Night"}],[20455,{"potential":true}]]}';

function fakeHost(value = null) {
  const locks = {
    async request(key, options, grant) {
      assert.equal(key, "loom.check-ins");
      assert.deepEqual(options, { ifAvailable: true });
      return grant({ name: key });
    }
  };
  const localStorage = {
    value,
    writes: 0,
    getItem(key) {
      assert.equal(key, "loom.check-ins");
      return this.value;
    },
    setItem(key, data) {
      assert.equal(key, "loom.check-ins");
      this.writes++;
      this.value = data;
    }
  };
  return { navigator: { locks }, localStorage };
}

const jan1 = Date.UTC(2026, 0, 1) / 86400000;
const empty = { period: false, time: null, moods: [], pain: null, symptoms: [] };
const full = { ...empty, time: "Evening", moods: ["Low", "Calm"], pain: "None" };
const historical = { ...full, moods: ["Anxious", "Irritable"], symptoms: ["Fatigue", "Nausea", "Bloating"] };
const current = { ...full, moods: ["Anxious", "Calm"], symptoms: ["Fatigue", "Nausea", "Headache"] };
const symptomOnly = { ...empty, symptoms: ["Fatigue"] };

module.exports = { jan1, empty, full, current, historical, symptomOnly, v1, v2, v3, v4, fakeHost };
