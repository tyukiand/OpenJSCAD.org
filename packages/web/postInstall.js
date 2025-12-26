// this copies the examples folder from the @jscad/examples repository locally
const path = require('node:path')
const fs = require('node:fs')

const ignoreExamples = { Imports: 1, Projects: 1 }

const copyAndProcessExamples = (examplesSrc) => {
  const examples = { 'Creating Shapes': [], 'Manipulating Shapes': [], Colors: [], Parameters: [], Other: [] }
  fs.writeFile('examples/examples.json', JSON.stringify(examples), (err) => {
    if (err) return console.log(err)
  })
}

