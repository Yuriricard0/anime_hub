const local = typeof location !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname)
export const edge = local ? '/api/kitsu/' : 'https://kitsu.app/api/edge/'
export const scheduleURL = local ? '/api/grade?date=' : 'https://api.tvmaze.com/schedule?country=JP&date='
export function imageURL(url: string) {
  return local ? url.replace(/^https:\/\/media\.kitsu\.(app|io)\//, '/api/capa/') : url
}
