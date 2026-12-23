// Build-generated locally bundled brand assets. Marks remain property of their owners.
const brandArtwork={};
for(const [category,name,slug,kind,d] of []){const row=serviceCatalog[category].find(x=>x[0]===name);if(row){row[1]=slug;if(kind==='path')brandPaths[slug]=d;else if(kind==='full')fullBrandLogos[slug]=d;}}
