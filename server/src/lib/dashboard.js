// Home-screen numbers come from both halves of the API.
// Each half registers a contributor; the dashboard route merges what they return (FR-11).
const contributors = { landlord: [], tenant: [] }

const addContributor = (role, fn) => contributors[role].push(fn)

async function collect(role, ctx) {
  const parts = await Promise.all(contributors[role].map((fn) => fn(ctx)))
  return Object.assign({}, ...parts)
}

module.exports = { addContributor, collect }
