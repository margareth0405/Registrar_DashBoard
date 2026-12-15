import {copyFileSync} from 'node:fs'
copyFileSync('node_modules/chart.js/dist/chart.umd.min.js','public/chart.js')
copyFileSync('node_modules/@e965/xlsx/dist/xlsx.full.min.js','public/xlsx.js')
copyFileSync('node_modules/papaparse/papaparse.min.js','public/csv.js')
