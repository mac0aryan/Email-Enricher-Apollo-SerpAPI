const csvParser = require('csv-parser');
const { Readable } = require('stream');

/**
 * Mirrors: Extract CSV node
 * Parses a CSV buffer into an array of row objects.
 */
async function parseCSV(buffer) {
  return new Promise((resolve, reject) => {
    const results = [];
    const stream = Readable.from(buffer);
    stream
      .pipe(csvParser())
      .on('data', (row) => results.push(row))
      .on('end', () => resolve(results))
      .on('error', reject);
  });
}

module.exports = { parseCSV };
