import {writeFileSync} from 'node:fs'
import {bundle} from './bundle.js'
writeFileSync('Registrar.html',bundle())
