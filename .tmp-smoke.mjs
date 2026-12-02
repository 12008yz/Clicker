const base = "http://localhost:3000";

const auth = await fetch(`${base}/auth/telegram`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ mock: true }),
});
if (!auth.ok) {
  console.error("auth", auth.status, await auth.text());
  process.exit(1);
}
const { token, me } = await auth.json();
const h = { Authorization: `Bearer ${token}` };

const health = await (await fetch(`${base}/health`)).json();
const click = await fetch(`${base}/game/click`, {
  method: "POST",
  headers: { ...h, "Content-Type": "application/json" },
  body: JSON.stringify({ count: 1 }),
});
const clickBody = await click.json();
const shop = await (await fetch(`${base}/shop`)).json();
const cosmetics = await (await fetch(`${base}/cosmetics`, { headers: h })).json();
const lb = await (await fetch(`${base}/leaderboard/week`, { headers: h })).json();
const chestClaim = await fetch(`${base}/game/chest/claim`, {
  method: "POST",
  headers: { ...h, "Content-Type": "application/json" },
  body: JSON.stringify({}),
});
const chestBody = await chestClaim.json();

const meKeys = Object.keys(me);
const profileKeys = Object.keys(me.profile);
const clickKeys = Object.keys(clickBody);
const skus = Array.isArray(shop) ? shop.map((s) => s.sku).sort() : shop;
const cosmeticIds = Array.isArray(cosmetics) ? cosmetics.map((c) => c.id).sort() : cosmetics;

console.log(
  JSON.stringify(
    {
      health,
      authOk: Boolean(token && me?.profile),
      meKeys,
      profileKeys,
      doubleDayActive: me.doubleDayActive,
      chest: me.chest,
      clickStatus: click.status,
      clickKeys,
      clickHasStreak: "streakDays" in clickBody && "chest" in clickBody,
      skus,
      cosmeticIds,
      lbWeek: lb.weekStart,
      lbEntries: Array.isArray(lb.entries) ? lb.entries.length : -1,
      chestClaimStatus: chestClaim.status,
      chestClaimError: chestBody.error ?? null,
    },
    null,
    2,
  ),
);
