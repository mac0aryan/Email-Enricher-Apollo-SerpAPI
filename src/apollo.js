const axios = require('axios');

const APOLLO_BASE = 'https://api.apollo.io/api/v1';

/**
 * Extracts a human-readable error message from an Axios error.
 */
function apolloError(err) {
  const status = err.response?.status;
  const data = err.response?.data;
  const apiMessage =
    data?.message ||
    data?.error ||
    data?.error_message ||
    (typeof data === 'string' ? data : null);
  return apiMessage
    ? `HTTP ${status}: ${apiMessage}`
    : `HTTP ${status ?? 'N/A'}: ${err.message}`;
}

async function getTopPeople(domain, roles, apolloApiKey) {
  const personTitles = ['CEO', 'Managing Director'];

  console.log(`  [Apollo] Searching people at domain: ${domain} | titles: ${personTitles.join(', ')}`);

  try {
    const response = await axios.post(
      `${APOLLO_BASE}/mixed_people/api_search`,
      {
        q_organization_domains_list: [domain],
        person_titles: personTitles,
        person_locations: ['India'],
        page: 1,
        per_page: 10,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apolloApiKey,
        },
      }
    );

    const people = response.data.people || [];
    console.log(`  [Apollo] Found ${people.length} people`);
    return people;
  } catch (err) {
    throw new Error(`[getTopPeople] ${apolloError(err)}`);
  }
}

function mapPeople(people, company, domain) {
  return people.map((person) => ({
    company,
    domain,
    person_id: person.id || '',
    name: [person.first_name, person.last_name_obfuscated ? person.first_name : person.last_name].filter(Boolean).join(' '),
    title: person.title || '',
    organization_name: person.organization?.name || company,
    has_email: person.has_email === true,
  }));
}

async function enrichPerson(person, apolloApiKey) {
  const nameParts = person.name.split(' ');
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ') || '';

  console.log(`    [Enrich] ${person.name} | ${person.title} @ ${person.organization_name}`);

  try {
    const response = await axios.post(
      `${APOLLO_BASE}/people/match`,
      {
        id: person.person_id,
        first_name: firstName,
        last_name: lastName,
        organization_name: person.organization_name,
        domain: person.domain || '',
        reveal_personal_emails: false,
        reveal_phone_number: false,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apolloApiKey,
        },
      }
    );

    return response.data.person || {};
  } catch (err) {
    throw new Error(`[enrichPerson] ${apolloError(err)}`);
  }
}

function formatPerson(enrichedPerson, fallbackCompany) {
  const empHistory = enrichedPerson.employment_history || [];
  const currentJob = empHistory.find((e) => e.current) || empHistory[0] || {};

  return {
    _skip: false,
    company: currentJob.organization_name || enrichedPerson.organization?.name || fallbackCompany || '',
    name: enrichedPerson.first_name || '',
    title: enrichedPerson.title || '',
    email: enrichedPerson.email || '',
    email_status: enrichedPerson.email_status || '',
  };
}

async function searchOrganization(companyName, apiKey) {
  try {
    const response = await axios.post(
      'https://api.apollo.io/api/v1/organizations/search',
      {
        q_organization_name: companyName,
        page: 1,
        per_page: 1,
      },
      {
        headers: {
          'Cache-Control': 'no-cache',
          'Content-Type': 'application/json',
          'X-Api-Key': apiKey,
        },
      }
    );

    const org = response.data.organizations?.[0];
    if (!org) return null;

    return {
      company: org.name,
      domain: org.primary_domain || '',
    };
  } catch (err) {
    throw new Error(`[searchOrganization] ${apolloError(err)}`);
  }
}

module.exports = {
  searchOrganization,
  getTopPeople,
  mapPeople,
  enrichPerson,
  formatPerson,
};