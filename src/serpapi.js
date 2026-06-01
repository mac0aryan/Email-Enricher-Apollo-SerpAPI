const axios = require('axios');

/**
 * Mirrors: Google Search node (SerpAPI)
 * Searches for the official website of a company.
 */
async function searchCompanyWebsite(companyName) {
  const serpApiKey = process.env.SERPAPI_KEY;
  if (!serpApiKey) throw new Error('SERPAPI_KEY is not set in .env');

  const query = `${companyName} official website -site:linkedin.com -site:facebook.com -site:instagram.com`;
  console.log(`  [Google Search] Querying: "${query}"`);

  const response = await axios.get('https://serpapi.com/search', {
    params: {
      q: query,
      api_key: serpApiKey,
      engine: 'google',
      num: 5,
    },
  });

  const organicResults = response.data.organic_results || [];
  const topResult = organicResults[0] || null;

  console.log(`  [Google Search] Top result: ${topResult?.link || 'none'}`);
  return { organicResults, topResult };
}

/**
 * Mirrors: Extract Domain node
 * Extracts a clean domain from a URL.
 */
const ccTLDs = ['co.uk', 'co.in', 'com.au', 'co.nz', 'co.za'];

function extractDomain(url) {
  if (!url) return '';
  try {
    const hostname = new URL(url).hostname;
    const parts = hostname.split('.');
    const lastTwo = parts.slice(-2).join('.');
    if (ccTLDs.includes(lastTwo)) {
      return parts.slice(-3).join('.'); // e.g. tcs.co.in
    }
    return lastTwo; // e.g. abb.com
  } catch {
    return '';
  }
}

module.exports = { searchCompanyWebsite, extractDomain };
