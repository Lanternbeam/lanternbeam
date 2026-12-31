// Who may control the home. Home Assistant's own user groups hold the answer, so the limit also applies outside this page.
// No network or page access, so it can be tested alone.
export const GROUPS = { full: 'system-users', view: 'system-read-only' }
const ADMIN = 'system-admin'

// Home Assistant adds up the groups someone is in, so the strongest one counts.
export const accessOf = u => u.is_owner || u.group_ids.includes(ADMIN) ? 'admin' : u.group_ids.includes(GROUPS.full) ? 'full' : u.group_ids.includes(GROUPS.view) ? 'view' : 'none'

export function buildPeople(users, me) {
  return users.filter(u => !u.system_generated).map(u => {
    const you = u.id === me.id, access = accessOf(u)
    const notes = [!u.is_active && 'Turned off in Home Assistant', !u.credentials.length && 'Has no login yet', u.local_only && 'Can only sign in at home'].filter(Boolean)
    // The owner always has every right in Home Assistant, and nobody should lock themselves out.
    return { id: u.id, name: u.name || u.username || 'No name', username: u.username, you, access, fixed: you || u.is_owner, notes }
  }).sort((a, b) => b.you - a.you || a.name.localeCompare(b.name))
}

export const changeRequest = (person, access) => ({ type: 'config/auth/update', user_id: person.id, group_ids: [GROUPS[access]] })

// An account can't ask which group it is in. Refreshing the home zone changes nothing, and is refused only to someone who may not control things.
export const accessCheck = { type: 'call_service', domain: 'homeassistant', service: 'update_entity', service_data: { entity_id: ['zone.home'] } }
export const isRefusal = e => e?.code === 'unauthorized' || /^unauthorized$/i.test(e?.message || '')

// What someone who may only look sees in place of each control. Buttons have nothing to show.
export const asReadings = controls => controls.flatMap(c => {
  const words = v => String(v).charAt(0).toUpperCase() + String(v).slice(1).replaceAll('_', ' ')
  if (c.kind === 'toggle') return [{ kind: 'said', text: c.on ? 'On' : 'Off' }]
  if (c.kind === 'range' || c.kind === 'step') return [{ kind: 'said', text: `${c.label} ${c.value}${c.unit}` }]
  if (c.kind === 'colors') return c.value < 0 ? [] : [{ kind: 'said', text: c.options[c.value].name }]
  return c.kind === 'choice' && c.value != null ? [{ kind: 'said', text: words(c.value) }] : []
})
export const onlyActs = id => ['button', 'input_button', 'scene', 'script'].includes(id.split('.')[0])
