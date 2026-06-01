const { stringify } = require("csv-stringify/sync");
const { parseCSV } = require("./csvUtils");
const { searchCompanyWebsite, extractDomain } = require("./serpapi");
const {
  getTopPeople,
  mapPeople,
  enrichPerson,
  formatPerson,
} = require("./apollo");

async function processCompaniesWorkflow(csvBuffer, apolloApiKey, roles) {
  const companies = await parseCSV(csvBuffer);
  console.log(`\n[Workflow] Loaded ${companies.length} companies from CSV`);

  const allContacts = [];

  for (let i = 0; i < companies.length; i++) {
    const row = companies[i];
    const companyName =
      row.company || row.Company || row.COMPANY || Object.values(row)[0] || "";

    const unverifiedDomain = row.domain || row.Domain || row.DOMAIN || "";

    if (!companyName) {
      console.log(`  [Loop] Row ${i + 1}: empty company name, skipping`);
      continue;
    }

    console.log(
      `\n[Loop] Processing company ${i + 1}/${companies.length}: "${companyName}"`,
    );

    let domain = unverifiedDomain;

    // --- Use file domain if available, else fall back to SerpAPI ---
    if (domain) {
      console.log(
        `  [Domain] Using file domain="${domain}" for "${companyName}"`,
      );
    } else {
      console.log(`  [SerpAPI] No file domain, searching for "${companyName}"`);
      try {
        const searchResult = await searchCompanyWebsite(companyName);
        const topUrl = searchResult?.topResult?.link || "";
        domain = topUrl ? extractDomain(topUrl) : "";

        if (domain) {
          console.log(
            `  [SerpAPI] Resolved domain="${domain}" for "${companyName}"`,
          );
        } else {
          console.log(
            `  [SerpAPI] No domain found for "${companyName}", skipping`,
          );
        }
      } catch (err) {
        console.error(`  [SerpAPI ERROR] "${companyName}": ${err.message}`);
      }
    }

    if (!domain) {
      console.log(`  [Skip] No domain available for "${companyName}", skipping`);
      continue;
    }

    // --- Get Top People ---
    let mappedPeople = [];
    try {
      const rawPeople = await getTopPeople(domain, roles, apolloApiKey);
      mappedPeople = mapPeople(rawPeople, companyName, domain);
    } catch (err) {
      console.error(
        `  [Get Top People] ERROR for domain "${domain}": ${err.message}`,
      );
    }

    if (mappedPeople.length === 0) {
      console.log(`  [Map People] No people found, moving to next company`);
      continue;
    }

    // --- Loop Over People (max 2 verified contacts per company) ---
    let enrichedCount = 0;

    for (const person of mappedPeople) {
      if (enrichedCount >= 2) {
        console.log(`    [Limit] 2 contacts collected for "${companyName}", stopping`);
        break;
      }

      if (!person.has_email) {
        console.log(
          `    [Skip] ${person.name} — no email in Apollo search, skipping enrich`,
        );
        continue;
      }

      let enriched = {};
      try {
        enriched = await enrichPerson(person, apolloApiKey);
      } catch (err) {
        console.error(
          `    [Enrich Person] ERROR for ${person.name}: ${err.message}`,
        );
      }

      const formatted = formatPerson(enriched, companyName);

      if (formatted._skip) {
        console.log(`    [If] Skipping ${person.name} (no verified email)`);
        continue;
      }

      const contact = {
        company: formatted.company,
        name: formatted.name,
        title: formatted.title,
        email: formatted.email,
        email_status: formatted.email_status,
      };
      console.log(
        `    [Insert row] ✓ ${contact.name} <${contact.email}> (${contact.email_status})`,
      );
      allContacts.push(contact);
      enrichedCount++;
    }
  }

  console.log(
    `\n[Workflow] Done. Total contacts collected: ${allContacts.length}`,
  );

  const csvOutput = stringify(allContacts, {
    header: true,
    columns: ["company", "name", "title", "email", "email_status"],
  });

  return csvOutput;
}

module.exports = { processCompaniesWorkflow };