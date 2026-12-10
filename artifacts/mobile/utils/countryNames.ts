// One canonical name per country, so photos, trips, flags and the globe all
// agree. Canonical names follow the bundled border data (Apple-style names).
// Sources of other spellings:
//   - Apple reverse geocoding (varies by iOS version/locale: Turkey/Türkiye,
//     Czechia, Côte d'Ivoire, ...)
//   - the globe's Natural Earth 3.3.0 GeoJSON, which uses short labels
//     ("Czech Rep.", "Korea", "Lao PDR", ...)
const ALIASES: Record<string, string> = {
  // Natural Earth globe labels
  "Fr. S. Antarctic Lands": "French Southern and Antarctic Lands",
  "Bosnia and Herz.": "Bosnia and Herzegovina",
  "Central African Rep.": "Central African Republic",
  "Côte d'Ivoire": "Ivory Coast",
  "Dem. Rep. Congo": "Democratic Republic of the Congo",
  Congo: "Republic of Congo",
  "N. Cyprus": "Cyprus",
  "Czech Rep.": "Czech Republic",
  "Dominican Rep.": "Dominican Republic",
  "Falkland Is.": "Falkland Islands",
  "Guinea-Bissau": "Guinea Bissau",
  "Eq. Guinea": "Equatorial Guinea",
  Korea: "South Korea",
  "Lao PDR": "Laos",
  "Dem. Rep. Korea": "North Korea",
  "W. Sahara": "Western Sahara",
  "S. Sudan": "South Sudan",
  "Solomon Is.": "Solomon Islands",
  Somaliland: "Somalia",
  "Timor-Leste": "East Timor",
  Turkey: "Türkiye",
  // Other spellings Apple's geocoder returns
  Turkiye: "Türkiye",
  "Republic of Türkiye": "Türkiye",
  Czechia: "Czech Republic",
  "Cote d'Ivoire": "Ivory Coast",
  "Congo - Kinshasa": "Democratic Republic of the Congo",
  "Congo (DRC)": "Democratic Republic of the Congo",
  "Congo - Brazzaville": "Republic of Congo",
  "Republic of the Congo": "Republic of Congo",
  "Myanmar (Burma)": "Myanmar",
  Burma: "Myanmar",
  "North Macedonia": "Macedonia",
  Eswatini: "Swaziland",
  "United States of America": "United States",
  USA: "United States",
  "Korea, Republic of": "South Korea",
  "Republic of Korea": "South Korea",
  "Palestinian Territories": "Palestine",
  "The Bahamas": "Bahamas",
  "The Gambia": "Gambia",
};

export function canonicalCountry(name: string): string;
export function canonicalCountry(name: string | undefined): string | undefined;
export function canonicalCountry(name: string | undefined): string | undefined {
  if (!name) return name;
  return ALIASES[name] ?? name;
}

// For the globe WebView, which renames its features with the same table.
export const COUNTRY_ALIASES_JS = JSON.stringify(ALIASES);
