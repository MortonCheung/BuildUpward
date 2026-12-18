const { simulate } = require(process.argv[2] + '/simulate.js')
const input = JSON.parse(process.env.REPLAY || '{"units":20,"audit":true,"strategy":"auto","seed":41,"runs":3}')
const result = simulate(input.replay || input)
console.log(JSON.stringify(result, null, 2))
if (result.reason) process.exitCode = 1
