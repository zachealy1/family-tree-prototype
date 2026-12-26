// Invented people, grouped from the youngest generation to the oldest.
// Each parent pair names its child or children in the preceding generation.
const archiveData = (() => {
  const branches = [
    { id: 'alder', name: 'Alder', accent: '#65775b', deep: '#384a32', colour: '#bcd5b8' },
    { id: 'mercer', name: 'Mercer', accent: '#a36b55', deep: '#694032', colour: '#e0c8bd' },
    { id: 'bennett', name: 'Bennett', accent: '#627f87', deep: '#354f59', colour: '#c1d4dd' },
    { id: 'vale', name: 'Vale', accent: '#9a7d4b', deep: '#5e4b2c', colour: '#e7dcc6' },
  ];
  const generations = [];
  const byName = new Map();

  function addGeneration(...households) {
    const generation = generations.length + 1;
    const row = [];
    for (const [childNames, ...members] of households) {
      const children = childNames.map(name => byName.get(name));
      const pair = members.map(([branchId, name, born, died, place, occupation, portrait]) => {
        const branch = branches.find(item => item.id === branchId);
        const id = name.toLowerCase().replaceAll(' ', '-');
        const person = { id, name, born, died, place, occupation, portrait, branch, generation, parents: [], children };
        byName.set(name, person);
        return person;
      });
      for (const child of children) child.parents = pair;
      for (const person of pair) {
        person.partner = children.length ? pair.find(other => other !== person) : null;
      }
      row.push(...pair);
    }
    generations.push(row);
  }

  // Person fields are branch, name, birth year, death year, birthplace, occupation and optional portrait path.
  addGeneration(
    [[], ['alder', 'Mira Alder', 2004, null, 'Bath', 'Illustrator'], ['alder', 'Kit Alder', 2007, null, 'Bristol', 'Student']],
  );
  addGeneration(
    [['Mira Alder', 'Kit Alder'], ['alder', 'Julian Alder', 1974, null, 'Bath', 'Book designer'], ['bennett', 'Eliza Bennett', 1976, null, 'Bristol', 'Architect']],
  );
  addGeneration(
    [['Julian Alder'], ['alder', 'Simon Alder', 1951, null, 'Bath', 'Archivist'], ['mercer', 'Alice Mercer', 1952, null, 'Swansea', 'Music teacher']],
    [['Eliza Bennett'], ['bennett', 'Robin Bennett', 1950, null, 'Bristol', 'Ceramicist'], ['vale', 'Iris Vale', 1953, null, 'Liverpool', 'Nurse']],
  );
  addGeneration(
    [['Simon Alder'], ['alder', 'Peter Alder', 1927, 2004, 'Bath', 'Bookbinder'], ['alder', 'Ruth Linden', 1928, 2015, 'Toronto', 'Teacher']],
    [['Alice Mercer'], ['mercer', 'Owen Mercer', 1923, 1999, 'Swansea', 'Mechanic'], ['mercer', 'Mabel Bowen', 1926, 2007, 'Cape Town', 'Librarian']],
    [['Robin Bennett'], ['bennett', 'John Bennett', 1926, 2013, 'Melbourne', 'Teacher'], ['bennett', 'Lydia Rowe', 1928, 2019, 'Bath', 'Nurse']],
    [['Iris Vale'], ['vale', 'Robert Vale', 1926, 2001, 'Liverpool', 'Electrician'], ['vale', 'Mary Keane', 1928, 2010, 'Dublin', 'Teacher']],
  );
  addGeneration(
    [['Peter Alder'], ['alder', 'Arthur Alder', 1898, 1972, 'Bath', 'Printer'], ['alder', 'Edith Snow', 1901, 1983, 'Wells', 'Seamstress']],
    [['Ruth Linden'], ['alder', 'Hugh Linden', 1903, 1979, 'Bristol', 'Railway clerk'], ['alder', 'Nora Reed', 1906, 1990, 'Bath', 'Florist']],
    [['Owen Mercer'], ['mercer', 'Alfred Mercer', 1894, 1962, 'Swansea', 'Shipwright'], ['mercer', 'Beatrice Lane', 1898, 1977, 'Swansea', 'Tailor']],
    [['Mabel Bowen'], ['mercer', 'Ivor Bowen', 1897, 1965, 'Cardiff', 'Carpenter'], ['mercer', 'Olive Price', 1900, 1982, 'Cardiff', 'Shopkeeper']],
    [['John Bennett'], ['bennett', 'Henry Bennett', 1901, 1971, 'Bristol', 'Dockworker'], ['bennett', 'Eleanor Dean', 1904, 1980, 'Bristol', 'Photographer']],
    [['Lydia Rowe'], ['bennett', 'Sidney Rowe', 1900, 1969, 'Bath', 'Cabinetmaker'], ['bennett', 'June Marsh', 1905, 1988, 'Wells', 'Dressmaker']],
    [['Robert Vale'], ['vale', 'James Vale', 1896, 1968, 'Liverpool', 'Stationmaster'], ['vale', 'Grace Doyle', 1900, 1980, 'Dublin', 'Milliner']],
    [['Mary Keane'], ['vale', 'Patrick Keane', 1894, 1975, 'Dublin', 'Typesetter'], ['vale', 'Alice Byrne', 1899, 1982, 'Dublin', 'Dressmaker']],
  );
  addGeneration(
    [['Arthur Alder'], ['alder', 'Clement Alder', 1865, 1909, 'Bath', 'Cobbler'], ['alder', 'Alice Wake', 1867, 1916, 'Bath', 'Chandler']],
    [['Edith Snow'], ['alder', 'George Snow', 1868, 1919, 'Wells', 'Cooper'], ['alder', 'Cecilia Lark', 1875, 1951, 'Bristol', 'Cheesemaker']],
    [['Hugh Linden'], ['alder', 'Edwin Linden', 1868, 1931, 'Wells', 'Chandler'], ['alder', 'Judith Allen', 1872, 1933, 'Bristol', 'Glazier']],
    [['Alfred Mercer'], ['mercer', 'Simon Mercer', 1863, 1913, 'Swansea', 'Embroiderer'], ['mercer', 'Frances Fielding', 1866, 1927, 'Swansea', 'Market trader']],
    [['Beatrice Lane'], ['mercer', 'Josiah Lane', 1870, 1937, 'Cardiff', 'Potter'], ['mercer', 'Emma Sharp', 1867, 1938, 'Swansea', 'Carpenter']],
    [['Ivor Bowen'], ['mercer', 'Maurice Bowen', 1864, 1921, 'Cardiff', 'Shepherd'], ['mercer', 'Catherine Emerson', 1867, 1942, 'Cardiff', 'Linen weaver']],
    [['Henry Bennett'], ['bennett', 'Edwin Bennett', 1873, 1926, 'Bristol', 'Dyer'], ['bennett', 'Florence Lewis', 1874, 1916, 'Bristol', 'Farmer']],
    [['Eleanor Dean'], ['bennett', 'Hugh Dean', 1878, 1930, 'Bristol', 'Embroiderer'], ['bennett', 'Esther Crowther', 1878, 1924, 'Bristol', 'Potter']],
    [['Sidney Rowe'], ['bennett', 'John Rowe', 1868, 1929, 'Bath', 'Chandler'], ['bennett', 'Rose Weaver', 1877, 1944, 'Bath', 'Chandler']],
    [['James Vale'], ['vale', 'Edwin Vale', 1870, 1935, 'Liverpool', 'Gardener'], ['vale', 'Annabel Poole', 1871, 1948, 'Liverpool', 'Dyer']],
    [['Grace Doyle'], ['vale', 'Felix Doyle', 1867, 1942, 'Liverpool', 'Cobbler'], ['vale', 'Frances Gale', 1869, 1948, 'Dublin', 'Potter']],
    [['Patrick Keane'], ['vale', 'Amos Keane', 1867, 1913, 'Dublin', 'Potter'], ['vale', 'Hannah Glover', 1865, 1936, 'Liverpool', 'Dyer']],
  );
  addGeneration(
    [['Clement Alder'], ['alder', 'John Alder', 1831, 1904, 'Wells', 'Merchant'], ['alder', 'Grace Wren', 1834, 1893, 'Bath', 'Miller']],
    [['Alice Wake'], ['alder', 'Amos Wake', 1840, 1901, 'Bath', 'Linen weaver'], ['alder', 'Harriet Voss', 1838, 1882, 'Bath', 'Dyer']],
    [['George Snow'], ['alder', 'Jasper Snow', 1840, 1896, 'Bath', 'Embroiderer'], ['alder', 'Hannah Fox', 1845, 1923, 'Wells', 'Miller']],
    [['Edwin Linden'], ['alder', 'Jasper Linden', 1841, 1886, 'Wells', 'Shepherd'], ['alder', 'Agatha Evans', 1843, 1897, 'Wells', 'Baker']],
    [['Simon Mercer'], ['mercer', 'Jasper Mercer', 1834, 1886, 'Swansea', 'Merchant'], ['mercer', 'Amelia Burke', 1838, 1884, 'Swansea', 'Cheesemaker']],
    [['Frances Fielding'], ['mercer', 'Hugh Fielding', 1840, 1884, 'Swansea', 'Wool spinner'], ['mercer', 'Beatrice Holland', 1841, 1920, 'Swansea', 'Gardener']],
    [['Maurice Bowen'], ['mercer', 'Alden Bowen', 1829, 1883, 'Cardiff', 'Cloth seller'], ['mercer', 'Laura Potter', 1841, 1899, 'Cardiff', 'Merchant']],
    [['Catherine Emerson'], ['mercer', 'Vincent Emerson', 1837, 1907, 'Cardiff', 'Chandler'], ['mercer', 'Jane Brook', 1839, 1889, 'Cardiff', 'Fisher']],
    [['Edwin Bennett'], ['bennett', 'Roger Bennett', 1840, 1904, 'Bristol', 'Tanner'], ['bennett', 'Helena Osborne', 1846, 1892, 'Bristol', 'Cooper']],
    [['Florence Lewis'], ['bennett', 'Ambrose Lewis', 1841, 1891, 'Bristol', 'Glazier'], ['bennett', 'Lydia Dale', 1844, 1909, 'Bristol', 'Cloth seller']],
    [['Hugh Dean'], ['bennett', 'Gilbert Dean', 1846, 1888, 'Bristol', 'Farmer'], ['bennett', 'Olive Lewis', 1849, 1916, 'Bristol', 'Basket maker']],
    [['Rose Weaver'], ['bennett', 'Edwin Weaver', 1842, 1888, 'Bath', 'Shopkeeper'], ['bennett', 'Grace Rivers', 1849, 1928, 'Bristol', 'Dyer']],
    [['Edwin Vale'], ['vale', 'Tobias Vale', 1837, 1914, 'Liverpool', 'Dyer'], ['vale', 'Matilda Doran', 1843, 1886, 'Dublin', 'Brewer']],
    [['Annabel Poole'], ['vale', 'Hugh Poole', 1844, 1921, 'Liverpool', 'Tanner'], ['vale', 'Lydia Ashby', 1846, 1907, 'Liverpool', 'Weaver']],
    [['Felix Doyle'], ['vale', 'Ambrose Doyle', 1832, 1877, 'Liverpool', 'Farmer'], ['vale', 'Mary Wyatt', 1843, 1923, 'Liverpool', 'Basket maker']],
    [['Frances Gale'], ['vale', 'Hugh Gale', 1838, 1910, 'Dublin', 'Cloth seller'], ['vale', 'Annabel Lyon', 1841, 1897, 'Dublin', 'Gardener']],
  );
  addGeneration(
    [['John Alder'], ['alder', 'Ralph Alder', 1800, 1880, 'Wells', 'Baker'], ['alder', 'Olive Beckett', 1802, 1848, 'Wells', 'Herbalist']],
    [['Grace Wren'], ['alder', 'Robert Wren', 1800, 1866, 'Bath', 'Potter'], ['alder', 'Agatha Nash', 1809, 1883, 'Bath', 'Herbalist']],
    [['Jasper Snow'], ['alder', 'Hugh Snow', 1805, 1879, 'Bath', 'Potter'], ['alder', 'Rose Fuller', 1817, 1869, 'Bath', 'Fisher']],
    [['Jasper Linden'], ['alder', 'Gilbert Linden', 1814, 1866, 'Wells', 'Cheesemaker'], ['alder', 'Isabel Moore', 1814, 1884, 'Wells', 'Miller']],
    [['Jasper Mercer'], ['mercer', 'Nicholas Mercer', 1806, 1884, 'Swansea', 'Market trader'], ['mercer', 'Agnes Holland', 1804, 1859, 'Swansea', 'Baker']],
    [['Laura Potter'], ['mercer', 'Roland Potter', 1812, 1861, 'Cardiff', 'Market trader'], ['mercer', 'Nell Fielding', 1815, 1871, 'Cardiff', 'Embroiderer']],
    [['Jane Brook'], ['mercer', 'Martin Brook', 1812, 1866, 'Cardiff', 'Linen weaver'], ['mercer', 'Helena Crowe', 1809, 1854, 'Cardiff', 'Carpenter']],
    [['Roger Bennett'], ['bennett', 'Francis Bennett', 1813, 1892, 'Wells', 'Brewer'], ['bennett', 'Edith Rook', 1815, 1891, 'Bristol', 'Shepherd']],
    [['Lydia Dale'], ['bennett', 'Francis Dale', 1816, 1890, 'Wells', 'Tanner'], ['bennett', 'Rose Finch', 1813, 1858, 'Bristol', 'Fisher']],
    [['Olive Lewis'], ['bennett', 'Francis Lewis', 1821, 1900, 'Bristol', 'Potter'], ['bennett', 'Edith Wren', 1819, 1895, 'Bristol', 'Linen weaver']],
    [['Grace Rivers'], ['bennett', 'Roger Rivers', 1821, 1880, 'Wells', 'Wool spinner'], ['bennett', 'Laura Carr', 1818, 1860, 'Bristol', 'Merchant']],
    [['Tobias Vale'], ['vale', 'Charles Vale', 1809, 1871, 'Dublin', 'Dyer'], ['vale', 'Elinor Wyatt', 1807, 1870, 'Liverpool', 'Cheesemaker']],
    [['Ambrose Doyle'], ['vale', 'Martin Doyle', 1800, 1868, 'Liverpool', 'Merchant'], ['vale', 'Catherine Hill', 1801, 1843, 'Liverpool', 'Cooper']],
    [['Mary Wyatt'], ['vale', 'Edmund Wyatt', 1813, 1889, 'Liverpool', 'Merchant'], ['vale', 'Olive Turner', 1815, 1868, 'Liverpool', 'Carpenter']],
    [['Hugh Gale'], ['vale', 'Lionel Gale', 1806, 1867, 'Dublin', 'Fisher'], ['vale', 'Eleanor Hyde', 1811, 1854, 'Liverpool', 'Market trader']],
  );
  addGeneration(
    [['Ralph Alder'], ['alder', 'Amos Alder', 1771, 1815, 'Wells', 'Chandler'], ['alder', 'Lydia Ward', 1769, 1832, 'Wells', 'Basket maker']],
    [['Agatha Nash'], ['alder', 'Lionel Nash', 1774, 1833, 'Bristol', 'Merchant'], ['alder', 'Amelia Crane', 1779, 1847, 'Bath', 'Tailor']],
    [['Gilbert Linden'], ['alder', 'Martin Linden', 1787, 1836, 'Wells', 'Wool spinner'], ['alder', 'Judith Drake', 1784, 1857, 'Wells', 'Baker']],
    [['Nicholas Mercer'], ['mercer', 'Tobias Mercer', 1773, 1815, 'Swansea', 'Miller'], ['mercer', 'Jane Weir', 1777, 1844, 'Swansea', 'Tailor']],
    [['Roland Potter'], ['mercer', 'Charles Potter', 1780, 1831, 'Cardiff', 'Cheesemaker'], ['mercer', 'Edith Drake', 1783, 1859, 'Cardiff', 'Miller']],
    [['Nell Fielding'], ['mercer', 'Martin Fielding', 1783, 1843, 'Cardiff', 'Tailor'], ['mercer', 'Clara Hare', 1787, 1839, 'Cardiff', 'Brewer']],
    [['Martin Brook'], ['mercer', 'John Brook', 1782, 1855, 'Cardiff', 'Potter'], ['mercer', 'Isabel Dale', 1786, 1851, 'Cardiff', 'Weaver']],
    [['Francis Bennett'], ['bennett', 'Benedict Bennett', 1779, 1844, 'Bristol', 'Shopkeeper'], ['bennett', 'Rachel Wood', 1787, 1844, 'Wells', 'Potter']],
    [['Edith Rook'], ['bennett', 'Nicholas Rook', 1789, 1836, 'Bristol', 'Carpenter'], ['bennett', 'Alice Lane', 1784, 1861, 'Bristol', 'Miller']],
    [['Francis Lewis'], ['bennett', 'Gilbert Lewis', 1793, 1842, 'Bath', 'Herbalist'], ['bennett', 'Elena Fielding', 1793, 1846, 'Bristol', 'Miller']],
    [['Laura Carr'], ['bennett', 'Felix Carr', 1790, 1842, 'Bristol', 'Dyer'], ['bennett', 'Clara Wake', 1789, 1842, 'Bristol', 'Glazier']],
    [['Charles Vale'], ['vale', 'Nicholas Vale', 1780, 1830, 'Dublin', 'Cheesemaker'], ['vale', 'Clara Burke', 1782, 1846, 'Dublin', 'Glazier']],
    [['Elinor Wyatt'], ['vale', 'Josiah Wyatt', 1776, 1822, 'Liverpool', 'Shepherd'], ['vale', 'Florence Dunn', 1778, 1833, 'Dublin', 'Glazier']],
    [['Eleanor Hyde'], ['vale', 'Thomas Hyde', 1779, 1850, 'Liverpool', 'Carpenter'], ['vale', 'Frances Glover', 1788, 1847, 'Liverpool', 'Cobbler']],
  );
  addGeneration(
    [['Amos Alder'], ['alder', 'Owen Alder', 1743, 1797, 'Wells', 'Tanner'], ['alder', 'Mercy Bishop', 1744, 1812, 'Wells', 'Farmer']],
    [['Lydia Ward'], ['alder', 'Roland Ward', 1740, 1798, 'Wells', 'Cloth seller'], ['alder', 'Beatrice Palmer', 1739, 1786, 'Wells', 'Weaver']],
    [['Judith Drake'], ['alder', 'Ambrose Drake', 1755, 1804, 'Wells', 'Glazier'], ['alder', 'Jane Palmer', 1754, 1798, 'Bath', 'Weaver']],
    [['Tobias Mercer'], ['mercer', 'William Mercer', 1738, 1786, 'Swansea', 'Cheesemaker'], ['mercer', 'Judith Fuller', 1748, 1793, 'Swansea', 'Brewer']],
    [['Charles Potter'], ['mercer', 'Owen Potter', 1747, 1806, 'Cardiff', 'Merchant'], ['mercer', 'Frances Bright', 1749, 1809, 'Cardiff', 'Tailor']],
    [['Edith Drake'], ['mercer', 'Felix Drake', 1752, 1827, 'Cardiff', 'Market trader'], ['mercer', 'Emma Palmer', 1753, 1830, 'Cardiff', 'Tanner']],
    [['Isabel Dale'], ['mercer', 'Vincent Dale', 1758, 1832, 'Cardiff', 'Cooper'], ['mercer', 'Mary Hare', 1756, 1836, 'Cardiff', 'Basket maker']],
    [['Benedict Bennett'], ['bennett', 'Gilbert Bennett', 1747, 1821, 'Bristol', 'Weaver'], ['bennett', 'Agatha Booth', 1756, 1799, 'Wells', 'Dyer']],
    [['Nicholas Rook'], ['bennett', 'Simon Rook', 1756, 1831, 'Bristol', 'Linen weaver'], ['bennett', 'Alice Fox', 1759, 1827, 'Bristol', 'Cloth seller']],
    [['Elena Fielding'], ['bennett', 'Simon Fielding', 1766, 1817, 'Bristol', 'Carpenter'], ['bennett', 'Edith Walsh', 1769, 1826, 'Bristol', 'Cobbler']],
    [['Felix Carr'], ['bennett', 'Owen Carr', 1758, 1816, 'Bristol', 'Shopkeeper'], ['bennett', 'Agnes Clay', 1760, 1813, 'Bristol', 'Gardener']],
    [['Nicholas Vale'], ['vale', 'Roland Vale', 1747, 1820, 'Dublin', 'Wool spinner'], ['vale', 'Judith Hare', 1756, 1815, 'Dublin', 'Cobbler']],
    [['Clara Burke'], ['vale', 'Nicholas Burke', 1755, 1806, 'Dublin', 'Tanner'], ['vale', 'Emma Lane', 1754, 1832, 'Dublin', 'Shopkeeper']],
    [['Florence Dunn'], ['vale', 'George Dunn', 1751, 1800, 'Dublin', 'Embroiderer'], ['vale', 'Margaret Fenn', 1750, 1799, 'Dublin', 'Embroiderer']],
    [['Thomas Hyde'], ['vale', 'Hugh Hyde', 1747, 1808, 'Liverpool', 'Brewer'], ['vale', 'Catherine Weller', 1753, 1817, 'Liverpool', 'Miller']],
  );
  addGeneration(
    [['Owen Alder'], ['alder', 'Alden Alder', 1710, 1781, 'Wells', 'Chandler'], ['alder', 'Beatrice Hyde', 1718, 1776, 'Wells', 'Baker']],
    [['Mercy Bishop'], ['alder', 'Matthew Bishop', 1711, 1791, 'Wells', 'Farmer'], ['alder', 'Lydia Turner', 1720, 1776, 'Wells', 'Tailor']],
    [['Beatrice Palmer'], ['alder', 'William Palmer', 1712, 1788, 'Wells', 'Embroiderer'], ['alder', 'Hazel Weaver', 1710, 1785, 'Wells', 'Basket maker']],
    [['Ambrose Drake'], ['alder', 'Benedict Drake', 1724, 1801, 'Wells', 'Tanner'], ['alder', 'Margaret Burke', 1727, 1801, 'Wells', 'Weaver']],
    [['William Mercer'], ['mercer', 'Silas Mercer', 1707, 1777, 'Swansea', 'Shopkeeper'], ['mercer', 'Alice Potter', 1709, 1781, 'Swansea', 'Market trader']],
    [['Owen Potter'], ['mercer', 'Ralph Potter', 1721, 1801, 'Cardiff', 'Baker'], ['mercer', 'Amelia Fuller', 1716, 1761, 'Cardiff', 'Cloth seller']],
    [['Frances Bright'], ['mercer', 'Edmund Bright', 1717, 1779, 'Cardiff', 'Farmer'], ['mercer', 'Elinor Booth', 1722, 1771, 'Cardiff', 'Dyer']],
    [['Felix Drake'], ['mercer', 'Nicholas Drake', 1719, 1796, 'Cardiff', 'Farmer'], ['mercer', 'Annabel Wyatt', 1722, 1785, 'Cardiff', 'Merchant']],
    [['Gilbert Bennett'], ['bennett', 'Matthew Bennett', 1719, 1770, 'Bath', 'Shopkeeper'], ['bennett', 'Edith Crowe', 1724, 1798, 'Bristol', 'Shepherd']],
    [['Simon Fielding'], ['bennett', 'Timothy Fielding', 1737, 1792, 'Bristol', 'Potter'], ['bennett', 'Alice Weller', 1739, 1804, 'Bristol', 'Market trader']],
    [['Owen Carr'], ['bennett', 'Silas Carr', 1731, 1797, 'Bristol', 'Farmer'], ['bennett', 'Mary Ashdown', 1732, 1797, 'Bristol', 'Farmer']],
    [['Roland Vale'], ['vale', 'Walter Vale', 1716, 1760, 'Dublin', 'Brewer'], ['vale', 'Florence Hyde', 1717, 1767, 'Dublin', 'Wool spinner']],
    [['Emma Lane'], ['vale', 'Lionel Lane', 1725, 1786, 'Dublin', 'Tailor'], ['vale', 'Alice Brook', 1726, 1803, 'Dublin', 'Tailor']],
    [['George Dunn'], ['vale', 'Jasper Dunn', 1725, 1799, 'Liverpool', 'Tailor'], ['vale', 'Grace Beckett', 1723, 1794, 'Dublin', 'Market trader']],
    [['Margaret Fenn'], ['vale', 'Philip Fenn', 1716, 1788, 'Dublin', 'Merchant'], ['vale', 'Olive Gale', 1720, 1763, 'Dublin', 'Glazier']],
  );
  addGeneration(
    [['Alden Alder'], ['alder', 'Roger Alder', 1684, 1749, 'Wells', 'Dyer'], ['alder', 'Anne Glover', 1687, 1766, 'Wells', 'Glazier']],
    [['Beatrice Hyde'], ['alder', 'Maurice Hyde', 1690, 1732, 'Wells', 'Shepherd'], ['alder', 'Hannah Turner', 1694, 1749, 'Wells', 'Cobbler']],
    [['Lydia Turner'], ['alder', 'George Turner', 1691, 1744, 'Wells', 'Tanner'], ['alder', 'Catherine North', 1692, 1761, 'Wells', 'Baker']],
    [['Hazel Weaver'], ['alder', 'Thomas Weaver', 1682, 1761, 'Wells', 'Farmer'], ['alder', 'Isabel Miles', 1680, 1758, 'Wells', 'Embroiderer']],
    [['Silas Mercer'], ['mercer', 'Francis Mercer', 1674, 1721, 'Swansea', 'Market trader'], ['mercer', 'Jane Grove', 1676, 1736, 'Swansea', 'Brewer']],
    [['Amelia Fuller'], ['mercer', 'Vincent Fuller', 1684, 1755, 'Swansea', 'Farmer'], ['mercer', 'Nell Weir', 1687, 1739, 'Swansea', 'Farmer']],
    [['Edmund Bright'], ['mercer', 'Nicholas Bright', 1683, 1749, 'Cardiff', 'Carpenter'], ['mercer', 'Mary Weller', 1688, 1758, 'Swansea', 'Linen weaver']],
    [['Matthew Bennett'], ['bennett', 'Tobias Bennett', 1691, 1747, 'Bath', 'Brewer'], ['bennett', 'Annabel Doran', 1696, 1759, 'Bath', 'Brewer']],
    [['Edith Crowe'], ['bennett', 'Charles Crowe', 1690, 1761, 'Bristol', 'Baker'], ['bennett', 'Agatha Hill', 1696, 1772, 'Bristol', 'Fisher']],
    [['Mary Ashdown'], ['bennett', 'Ambrose Ashdown', 1704, 1760, 'Bath', 'Cooper'], ['bennett', 'Elizabeth Pritchard', 1702, 1752, 'Bristol', 'Herbalist']],
    [['Walter Vale'], ['vale', 'Vincent Vale', 1682, 1728, 'Dublin', 'Miller'], ['vale', 'Rebecca Dean', 1687, 1744, 'Dublin', 'Cloth seller']],
    [['Florence Hyde'], ['vale', 'Owen Hyde', 1691, 1745, 'Dublin', 'Wool spinner'], ['vale', 'Lydia Moore', 1693, 1768, 'Dublin', 'Basket maker']],
    [['Grace Beckett'], ['vale', 'Elias Beckett', 1692, 1764, 'Dublin', 'Baker'], ['vale', 'Hazel Hardy', 1698, 1770, 'Dublin', 'Tailor']],
    [['Philip Fenn'], ['vale', 'Matthew Fenn', 1690, 1733, 'Dublin', 'Glazier'], ['vale', 'Grace Emerson', 1693, 1743, 'Liverpool', 'Carpenter']],
  );
  addGeneration(
    [['Roger Alder'], ['alder', 'Francis Alder', 1655, 1730, 'Wells', 'Linen weaver'], ['alder', 'Hazel North', 1661, 1716, 'Bath', 'Herbalist']],
    [['Maurice Hyde'], ['alder', 'John Hyde', 1656, 1703, 'Wells', 'Weaver'], ['alder', 'Olive Wicks', 1664, 1712, 'Wells', 'Fisher']],
    [['Hannah Turner'], ['alder', 'Amos Turner', 1663, 1722, 'Bath', 'Cheesemaker'], ['alder', 'Hester North', 1668, 1748, 'Wells', 'Market trader']],
    [['Isabel Miles'], ['alder', 'Lionel Miles', 1648, 1691, 'Wells', 'Fisher'], ['alder', 'Jane Keys', 1649, 1705, 'Bath', 'Carpenter']],
    [['Francis Mercer'], ['mercer', 'Ambrose Mercer', 1640, 1717, 'Cardiff', 'Miller'], ['mercer', 'Alice Lark', 1646, 1692, 'Swansea', 'Cheesemaker']],
    [['Nicholas Bright'], ['mercer', 'William Bright', 1655, 1727, 'Cardiff', 'Basket maker'], ['mercer', 'Mercy Rowland', 1655, 1704, 'Cardiff', 'Cheesemaker']],
    [['Mary Weller'], ['mercer', 'William Weller', 1658, 1734, 'Swansea', 'Shepherd'], ['mercer', 'Alice Ford', 1658, 1704, 'Swansea', 'Market trader']],
    [['Tobias Bennett'], ['bennett', 'Lionel Bennett', 1665, 1712, 'Bristol', 'Weaver'], ['bennett', 'Sarah Clay', 1665, 1733, 'Bath', 'Cloth seller']],
    [['Charles Crowe'], ['bennett', 'Vincent Crowe', 1659, 1731, 'Bath', 'Baker'], ['bennett', 'Anne Doran', 1664, 1718, 'Bristol', 'Cooper']],
    [['Ambrose Ashdown'], ['bennett', 'Thomas Ashdown', 1674, 1730, 'Bath', 'Merchant'], ['bennett', 'Catherine Crowe', 1680, 1734, 'Bath', 'Fisher']],
    [['Vincent Vale'], ['vale', 'Owen Vale', 1647, 1714, 'Dublin', 'Miller'], ['vale', 'Cecilia Potter', 1657, 1728, 'Dublin', 'Gardener']],
    [['Elias Beckett'], ['vale', 'Ralph Beckett', 1661, 1717, 'Dublin', 'Herbalist'], ['vale', 'Alice Voss', 1665, 1725, 'Dublin', 'Tailor']],
    [['Grace Emerson'], ['vale', 'Nicholas Emerson', 1658, 1700, 'Liverpool', 'Miller'], ['vale', 'Mary Lewis', 1664, 1741, 'Liverpool', 'Merchant']],
  );
  addGeneration(
    [['Francis Alder'], ['alder', 'Matthew Alder', 1627, 1689, 'Wells', 'Market trader'], ['alder', 'Jane Osborne', 1627, 1698, 'Wells', 'Linen weaver']],
    [['Amos Turner'], ['alder', 'Edmund Turner', 1635, 1686, 'Bath', 'Gardener'], ['alder', 'Elena Holland', 1637, 1708, 'Bath', 'Linen weaver']],
    [['Lionel Miles'], ['alder', 'Hugh Miles', 1621, 1666, 'Wells', 'Weaver'], ['alder', 'Anne Kent', 1625, 1692, 'Bath', 'Wool spinner']],
    [['Ambrose Mercer'], ['mercer', 'Richard Mercer', 1611, 1674, 'Cardiff', 'Cheesemaker'], ['mercer', 'Sarah Wells', 1616, 1659, 'Cardiff', 'Fisher']],
    [['Alice Lark'], ['mercer', 'Matthew Lark', 1615, 1683, 'Cardiff', 'Cloth seller'], ['mercer', 'Harriet Booth', 1621, 1666, 'Swansea', 'Weaver']],
    [['Lionel Bennett'], ['bennett', 'Silas Bennett', 1632, 1708, 'Bristol', 'Shopkeeper'], ['bennett', 'Nell Clay', 1638, 1716, 'Bristol', 'Brewer']],
    [['Sarah Clay'], ['bennett', 'Jasper Clay', 1636, 1713, 'Bath', 'Tailor'], ['bennett', 'Mary Holland', 1637, 1715, 'Bath', 'Baker']],
    [['Thomas Ashdown'], ['bennett', 'Henry Ashdown', 1640, 1688, 'Bath', 'Fisher'], ['bennett', 'Joan Holt', 1651, 1730, 'Bath', 'Shopkeeper']],
    [['Owen Vale'], ['vale', 'Lionel Vale', 1620, 1698, 'Dublin', 'Baker'], ['vale', 'Grace Hardy', 1616, 1681, 'Liverpool', 'Basket maker']],
    [['Ralph Beckett'], ['vale', 'Walter Beckett', 1631, 1691, 'Dublin', 'Cheesemaker'], ['vale', 'Hannah Wren', 1636, 1716, 'Dublin', 'Shepherd']],
    [['Mary Lewis'], ['vale', 'Owen Lewis', 1635, 1678, 'Liverpool', 'Cloth seller'], ['vale', 'Rachel Birch', 1633, 1692, 'Liverpool', 'Baker']],
  );
  addGeneration(
    [['Matthew Alder'], ['alder', 'Maurice Alder', 1597, 1675, 'Wells', 'Tanner'], ['alder', 'Sarah Thatch', 1597, 1651, 'Wells', 'Weaver']],
    [['Elena Holland'], ['alder', 'Jasper Holland', 1611, 1665, 'Bath', 'Linen weaver'], ['alder', 'Elinor Abbott', 1606, 1685, 'Bristol', 'Shepherd']],
    [['Anne Kent'], ['alder', 'Roger Kent', 1593, 1648, 'Bath', 'Herbalist'], ['alder', 'Florence Dale', 1598, 1651, 'Bath', 'Merchant']],
    [['Richard Mercer'], ['mercer', 'Robert Mercer', 1578, 1650, 'Cardiff', 'Potter'], ['mercer', 'Florence Holt', 1581, 1658, 'Swansea', 'Miller']],
    [['Matthew Lark'], ['mercer', 'Alden Lark', 1586, 1658, 'Cardiff', 'Cobbler'], ['mercer', 'Rachel Nash', 1591, 1660, 'Cardiff', 'Wool spinner']],
    [['Harriet Booth'], ['mercer', 'Amos Booth', 1595, 1669, 'Cardiff', 'Tanner'], ['mercer', 'Helena Brook', 1595, 1644, 'Swansea', 'Linen weaver']],
    [['Silas Bennett'], ['bennett', 'Owen Bennett', 1600, 1661, 'Bristol', 'Glazier'], ['bennett', 'Elizabeth Drake', 1608, 1687, 'Wells', 'Cheesemaker']],
    [['Jasper Clay'], ['bennett', 'Simon Clay', 1608, 1683, 'Wells', 'Wool spinner'], ['bennett', 'Mercy Rook', 1606, 1654, 'Wells', 'Brewer']],
    [['Henry Ashdown'], ['bennett', 'Silas Ashdown', 1614, 1674, 'Bath', 'Weaver'], ['bennett', 'Sarah Lyon', 1610, 1666, 'Bath', 'Baker']],
    [['Lionel Vale'], ['vale', 'George Vale', 1589, 1636, 'Dublin', 'Carpenter'], ['vale', 'Marian Lloyd', 1594, 1660, 'Dublin', 'Merchant']],
    [['Grace Hardy'], ['vale', 'Hugh Hardy', 1588, 1666, 'Liverpool', 'Potter'], ['vale', 'Helena Miles', 1592, 1672, 'Liverpool', 'Shopkeeper']],
  );
  addGeneration(
    [['Maurice Alder'], ['alder', 'Edwin Alder', 1569, 1637, 'Bristol', 'Dyer'], ['alder', 'Laura Fielding', 1573, 1629, 'Wells', 'Tailor']],
    [['Jasper Holland'], ['alder', 'Edwin Holland', 1578, 1652, 'Bath', 'Linen weaver'], ['alder', 'Cecilia Hart', 1587, 1632, 'Bath', 'Tanner']],
    [['Roger Kent'], ['alder', 'Clement Kent', 1559, 1608, 'Bath', 'Linen weaver'], ['alder', 'Elena Miles', 1568, 1614, 'Bath', 'Cobbler']],
    [['Robert Mercer'], ['mercer', 'Philip Mercer', 1548, 1600, 'Cardiff', 'Cobbler'], ['mercer', 'Sarah Lloyd', 1547, 1601, 'Cardiff', 'Embroiderer']],
    [['Alden Lark'], ['mercer', 'Ambrose Lark', 1551, 1628, 'Cardiff', 'Potter'], ['mercer', 'Florence Keys', 1562, 1621, 'Cardiff', 'Cheesemaker']],
    [['Owen Bennett'], ['bennett', 'Alden Bennett', 1570, 1639, 'Wells', 'Gardener'], ['bennett', 'Helena Fielding', 1575, 1646, 'Bristol', 'Shopkeeper']],
    [['Simon Clay'], ['bennett', 'Lionel Clay', 1582, 1629, 'Wells', 'Tanner'], ['bennett', 'Alice Thatch', 1585, 1644, 'Wells', 'Shepherd']],
    [['Silas Ashdown'], ['bennett', 'John Ashdown', 1581, 1630, 'Wells', 'Wool spinner'], ['bennett', 'Esther Frost', 1589, 1667, 'Bristol', 'Farmer']],
    [['George Vale'], ['vale', 'Elias Vale', 1560, 1625, 'Dublin', 'Merchant'], ['vale', 'Amelia Wells', 1564, 1606, 'Dublin', 'Miller']],
    [['Marian Lloyd'], ['vale', 'William Lloyd', 1566, 1617, 'Liverpool', 'Brewer'], ['vale', 'Marian Bell', 1568, 1641, 'Dublin', 'Brewer']],
  );
  addGeneration(
    [['Edwin Alder'], ['alder', 'Philip Alder', 1534, 1596, 'Bristol', 'Brewer'], ['alder', 'Elizabeth Burke', 1540, 1597, 'Bristol', 'Brewer']],
    [['Elena Miles'], ['alder', 'Simon Miles', 1540, 1600, 'Bath', 'Basket maker'], ['alder', 'Florence Potter', 1539, 1581, 'Bath', 'Basket maker']],
    [['Philip Mercer'], ['mercer', 'Stephen Mercer', 1519, 1580, 'Cardiff', 'Chandler'], ['mercer', 'Hester Ware', 1523, 1570, 'Cardiff', 'Cooper']],
    [['Sarah Lloyd'], ['mercer', 'Nicholas Lloyd', 1517, 1586, 'Swansea', 'Baker'], ['mercer', 'Olive Lake', 1522, 1588, 'Cardiff', 'Cloth seller']],
    [['Alden Bennett'], ['bennett', 'Hugh Bennett', 1537, 1615, 'Wells', 'Miller'], ['bennett', 'Edith Nash', 1542, 1613, 'Bristol', 'Dyer']],
    [['Helena Fielding'], ['bennett', 'William Fielding', 1543, 1588, 'Bristol', 'Baker'], ['bennett', 'Anne Shaw', 1544, 1596, 'Bristol', 'Chandler']],
    [['Elias Vale'], ['vale', 'Ambrose Vale', 1529, 1592, 'Dublin', 'Cobbler'], ['vale', 'Mercy Fuller', 1530, 1581, 'Dublin', 'Merchant']],
    [['Amelia Wells'], ['vale', 'Matthew Wells', 1532, 1609, 'Dublin', 'Miller'], ['vale', 'Emma Beckett', 1541, 1612, 'Dublin', 'Embroiderer']],
    [['William Lloyd'], ['vale', 'Roland Lloyd', 1537, 1597, 'Liverpool', 'Cooper'], ['vale', 'Isabel Fenn', 1542, 1590, 'Liverpool', 'Chandler']],
  );
  addGeneration(
    [['Philip Alder'], ['alder', 'Tobias Alder', 1505, 1568, 'Bristol', 'Weaver'], ['alder', 'Joan Kent', 1505, 1553, 'Bristol', 'Cooper']],
    [['Florence Potter'], ['alder', 'Edwin Potter', 1506, 1568, 'Bath', 'Herbalist'], ['alder', 'Frances Moore', 1515, 1582, 'Bath', 'Chandler']],
    [['Stephen Mercer'], ['mercer', 'Benedict Mercer', 1489, 1542, 'Cardiff', 'Cloth seller'], ['mercer', 'Rachel Hawke', 1488, 1567, 'Swansea', 'Basket maker']],
    [['Nicholas Lloyd'], ['mercer', 'Owen Lloyd', 1482, 1561, 'Swansea', 'Carpenter'], ['mercer', 'Hazel Lewis', 1490, 1570, 'Cardiff', 'Cloth seller']],
    [['Olive Lake'], ['mercer', 'Hugh Lake', 1488, 1533, 'Cardiff', 'Linen weaver'], ['mercer', 'Emma Rook', 1493, 1560, 'Cardiff', 'Cobbler']],
    [['Hugh Bennett'], ['bennett', 'George Bennett', 1502, 1548, 'Wells', 'Herbalist'], ['bennett', 'Marian Thatch', 1508, 1587, 'Wells', 'Chandler']],
    [['William Fielding'], ['bennett', 'Edmund Fielding', 1512, 1579, 'Bristol', 'Cooper'], ['bennett', 'Hannah Wyatt', 1513, 1584, 'Bristol', 'Fisher']],
    [['Ambrose Vale'], ['vale', 'Henry Vale', 1496, 1549, 'Dublin', 'Wool spinner'], ['vale', 'Olive Reed', 1501, 1581, 'Dublin', 'Cheesemaker']],
    [['Roland Lloyd'], ['vale', 'Jasper Lloyd', 1502, 1548, 'Dublin', 'Basket maker'], ['vale', 'Helena Holt', 1508, 1582, 'Liverpool', 'Tailor']],
  );
  addGeneration(
    [['Tobias Alder'], ['alder', 'Jasper Alder', 1479, 1546, 'Bristol', 'Cloth seller'], ['alder', 'Marian Finch', 1479, 1525, 'Wells', 'Cloth seller']],
    [['Frances Moore'], ['alder', 'Ralph Moore', 1489, 1551, 'Bath', 'Cobbler'], ['alder', 'Elena Wren', 1490, 1552, 'Bath', 'Carpenter']],
    [['Benedict Mercer'], ['mercer', 'Vincent Mercer', 1455, 1499, 'Cardiff', 'Shepherd'], ['mercer', 'Isabel Nash', 1458, 1517, 'Swansea', 'Market trader']],
    [['George Bennett'], ['bennett', 'Nicholas Bennett', 1476, 1551, 'Wells', 'Shepherd'], ['bennett', 'Nell Burke', 1474, 1532, 'Wells', 'Embroiderer']],
    [['Marian Thatch'], ['bennett', 'Ezra Thatch', 1480, 1524, 'Wells', 'Gardener'], ['bennett', 'Anne Lake', 1477, 1536, 'Wells', 'Fisher']],
    [['Henry Vale'], ['vale', 'Ezra Vale', 1466, 1525, 'Dublin', 'Cloth seller'], ['vale', 'Margaret Nash', 1465, 1516, 'Dublin', 'Gardener']],
    [['Jasper Lloyd'], ['vale', 'Walter Lloyd', 1469, 1549, 'Dublin', 'Dyer'], ['vale', 'Helena Walsh', 1476, 1551, 'Dublin', 'Glazier']],
  );
  addGeneration(
    [['Jasper Alder'], ['alder', 'Robert Alder', 1451, 1523, 'Wells', 'Cloth seller'], ['alder', 'Eve Carr', 1452, 1529, 'Bristol', 'Chandler']],
    [['Ralph Moore'], ['alder', 'Timothy Moore', 1457, 1524, 'Wells', 'Cobbler'], ['alder', 'Eve Rowland', 1464, 1515, 'Bristol', 'Tailor']],
    [['Vincent Mercer'], ['mercer', 'Roland Mercer', 1429, 1499, 'Cardiff', 'Cobbler'], ['mercer', 'Helena Hare', 1431, 1499, 'Swansea', 'Basket maker']],
    [['Nicholas Bennett'], ['bennett', 'Walter Bennett', 1444, 1507, 'Wells', 'Wool spinner'], ['bennett', 'Elizabeth Thorne', 1445, 1504, 'Bristol', 'Dyer']],
    [['Ezra Vale'], ['vale', 'Richard Vale', 1439, 1482, 'Dublin', 'Fisher'], ['vale', 'Jane Burke', 1441, 1516, 'Liverpool', 'Linen weaver']],
    [['Margaret Nash'], ['vale', 'Owen Nash', 1439, 1490, 'Dublin', 'Miller'], ['vale', 'Isabel Swift', 1436, 1499, 'Dublin', 'Shopkeeper']],
  );

  const people = generations.flat();
  const byId = new Map(people.map(person => [person.id, person]));
  // Locations are town centres. Label offsets separate neighbouring pins.
  const regions = [
    {
      id: 'britain-ireland', name: 'Britain and Ireland', coordinates: [-4, 52.5], zoom: 11,
      towns: [
        ['Bath', 'England', [-2.36, 51.38], [19, 7]],
        ['Bristol', 'England', [-2.59, 51.45], [7, -1]],
        ['Cardiff', 'Wales', [-3.18, 51.48], [-12, 11]],
        ['Dublin', 'Ireland', [-6.26, 53.35], [-11, -12]],
        ['Liverpool', 'England', [-2.99, 53.41], [7, -10]],
        ['Swansea', 'Wales', [-3.94, 51.62], [-13, -2]],
        ['Wells', 'England', [-2.65, 51.21], [4, 14]],
      ],
    },
    {
      id: 'north-america', name: 'North America', coordinates: [-75, 43.3], zoom: 9,
      towns: [
        ['Boston', 'Massachusetts, USA', [-71.06, 42.36], [7, 1]],
        ['Montréal', 'Québec, Canada', [-73.57, 45.5], [3, -5]],
        ['New York', 'New York, USA', [-74.01, 40.71], [-4, 8]],
        ['Toronto', 'Ontario, Canada', [-79.38, 43.65], [-6, -2]],
      ],
    },
    {
      id: 'south-america', name: 'South America', coordinates: [-57.4, -34.7], zoom: 12,
      towns: [
        ['Buenos Aires', 'Argentina', [-58.38, -34.6], [-10, -3]],
        ['Montevideo', 'Uruguay', [-56.16, -34.9], [10, 3]],
      ],
    },
    {
      id: 'south-africa', name: 'South Africa', coordinates: [24.8, -30.7], zoom: 8,
      towns: [
        ['Cape Town', 'Western Cape', [18.42, -33.92]],
        ['Durban', 'KwaZulu-Natal', [31.02, -29.86], [4, 3]],
        ['Johannesburg', 'Gauteng', [28.05, -26.2], [-3, -3]],
      ],
    },
    {
      id: 'india', name: 'India', coordinates: [76.4, 15.1], zoom: 8,
      towns: [
        ['Chennai', 'Tamil Nadu, India', [80.27, 13.08], [4, 0]],
        ['Kochi', 'Kerala, India', [76.27, 9.93], [-2, 4]],
        ['Mumbai', 'Maharashtra, India', [72.88, 19.08], [-3, -3]],
      ],
    },
    {
      id: 'australia', name: 'Australia', coordinates: [145, -35.8], zoom: 8,
      towns: [
        ['Adelaide', 'South Australia', [138.6, -34.93]],
        ['Melbourne', 'Victoria, Australia', [144.96, -37.81], [0, 3]],
        ['Sydney', 'New South Wales, Australia', [151.21, -33.87]],
      ],
    },
  ];

  // Family moves share an entry where several people travelled together.
  const moves = [
    [1455, 'Swansea', 'Roland Mercer'],
    [1469, 'Bristol', 'Robert Alder'],
    [1471, 'Dublin', 'Jane Burke'],
    [1472, 'Wells', 'Elizabeth Thorne'],
    [1848, 'Liverpool', 'Charles Vale'],
    [1869, 'Montréal', 'John Alder', 'Grace Wren'],
    [1875, 'Buenos Aires', 'Jasper Mercer', 'Amelia Burke'],
    [1878, 'Montevideo', 'Jasper Mercer', 'Amelia Burke'],
    [1882, 'New York', 'Roger Bennett', 'Helena Osborne'],
    [1883, 'Boston', 'Edmund Wyatt', 'Mary Wyatt'],
    [1886, 'Mumbai', 'Hugh Poole', 'Lydia Ashby'],
    [1889, 'Kochi', 'Jasper Snow', 'Hannah Fox'],
    [1891, 'Chennai', 'Hugh Poole', 'Lydia Ashby'],
    [1894, 'Adelaide', 'Vincent Emerson'],
    [1899, 'Cape Town', 'Edwin Vale', 'Annabel Poole'],
    [1905, 'Durban', 'Edwin Vale', 'Annabel Poole'],
    [1907, 'Johannesburg', 'Catherine Emerson'],
    [1912, 'Buenos Aires', 'Felix Doyle', 'Frances Gale'],
    [1918, 'New York', 'Edwin Bennett'],
    [1924, 'Melbourne', 'Henry Bennett', 'Eleanor Dean'],
    [1925, 'Cape Town', 'Ivor Bowen', 'Olive Price'],
    [1927, 'Toronto', 'Hugh Linden', 'Nora Reed'],
    [1930, 'Cardiff', 'Ivor Bowen', 'Olive Price', 'Mabel Bowen'],
    [1932, 'Bristol', 'Henry Bennett', 'Eleanor Dean', 'John Bennett'],
    [1933, 'Bristol', 'Hugh Linden', 'Nora Reed', 'Ruth Linden'],
    [1950, 'Liverpool', 'Mary Keane'],
    [1959, 'Sydney', 'Alfred Mercer', 'Beatrice Lane'],
    [1971, 'Adelaide', 'Beatrice Lane'],
    [1973, 'Bath', 'Alice Mercer'],
    [1974, 'Bristol', 'Iris Vale'],
    [1981, 'Johannesburg', 'Peter Alder', 'Ruth Linden'],
    [1988, 'Bath', 'Peter Alder', 'Ruth Linden'],
    [1998, 'Boston', 'Julian Alder', 'Eliza Bennett'],
    [2002, 'Bath', 'Julian Alder', 'Eliza Bennett'],
    [2006, 'Bristol', 'Julian Alder', 'Eliza Bennett', 'Mira Alder'],
    [2023, 'Sydney', 'Mira Alder'],
    [2025, 'Montréal', 'Kit Alder'],
  ];
  for (const person of people) {
    person.events = [{ type: 'Born', year: person.born, place: person.place }];
  }
  for (const [year, place, ...names] of moves) {
    for (const name of names) byName.get(name).events.push({ type: 'Moved', year, place });
  }
  for (const person of people) {
    if (person.died) person.events.push({ type: 'Died', year: person.died, place: person.events.at(-1).place });
  }

  // Place and branch come from the same person the reader opens.
  const records = [
    {
      id: 'portrait', title: 'The cottage doorstep', type: 'Photograph', date: 'c. 1912',
      person: 'arthur-alder', image: 'assets/doorstep-portrait.png',
      imageAlt: 'Sepia photograph of six people outside a stone cottage',
      description: 'A print from Arthur Alder’s collection. Someone pencilled “the house in Bath” on the back, but left the six figures unnamed.',
    },
    {
      id: 'workshop', title: 'The dockyard roll', type: 'Employment record', date: '1917',
      person: 'alfred-mercer', image: 'assets/dockyard-roll.jpg',
      imageAlt: 'A dockyard ledger with ruled columns and handwritten entries',
      crop: '50% 51%', description: 'The yard listed Alfred Mercer among the shipwrights working in Swansea in 1917.',
      excerpt: ['ALFRED MERCER', 'Shipwright', 'Swansea yard', '1917'],
    },
    {
      id: 'household', title: 'A household in Dublin', type: 'Household return', date: '1926',
      person: 'patrick-keane', alsoLinked: ['alice-byrne'], image: 'assets/household-return.jpg',
      imageAlt: 'A household return with a printed heading and handwritten entries',
      crop: '50% 41%', description: 'A return for the Dublin home of Patrick Keane and Alice Byrne, two years before the birth of their daughter Mary.',
      excerpt: ['PATRICK KEANE', 'Typesetter', 'Keane and Byrne household', 'Dublin, 1926'],
    },
    {
      id: 'cabinet', title: 'The cabinetmaker’s ledger', type: 'Trade directory', date: '1932',
      person: 'sidney-rowe', image: 'assets/cabinetmakers-ledger.jpg',
      imageAlt: 'A trade ledger with faded handwriting on lined paper',
      crop: '50% 46%', description: 'An account from Sidney Rowe’s workshop in Bath for two oak drawers and a set of brass handles.',
      excerpt: ['SIDNEY ROWE', 'Cabinetmaker', 'Bath workshop', '1932'],
    },
  ].map(record => {
    const { branch, place } = byId.get(record.person);
    return { ...record, branch: branch.id, place, personIds: [record.person, ...(record.alsoLinked || [])] };
  });

  const chapters = [
    {
      record: 'portrait', title: 'Outside the cottage',
      story: 'Six people crowd onto a doorstep in Bath. The woman on the left is laughing. On the back, a pencilled note names the house and leaves out everyone in the picture.',
      paragraphs: [
        'Arthur Alder kept this print with the proofs he brought home from work. His son Peter took it to the bindery years later and slipped it into the endpapers of a family album.',
        'Peter’s grandson Julian designs books. When he lifted the print out to scan it, the outline of the old photograph was still there, a pale rectangle in the paper.',
      ],
    },
    {
      record: 'workshop', title: 'At the Swansea docks',
      story: 'On the 1917 roll, Alfred Mercer’s whole working life fits into a line of ink. He was twenty-three and already a shipwright.',
      paragraphs: [
        'Alfred and Beatrice Lane both grew up in Swansea. Their son Owen could tell from the pitch of a motor when a bearing was starting to wear. He became a mechanic.',
        'Owen’s daughter Alice made a living listening too. Every Thursday she cleared a space in the front room for a row of little chairs and taught music until dark.',
      ],
    },
    {
      record: 'household', title: 'Across the Irish Sea',
      story: 'Patrick Keane set type and Alice Byrne made dresses. At home in Dublin, they shared one long table for reading proofs and cutting patterns.',
      paragraphs: [
        'Their daughter Mary was born in 1928. She remembered the tiny scraps of paper her father brought home for her to draw on, each one carrying a backwards letter in black ink.',
        'In Liverpool, Robert Vale grew up beside the station where his father James worked. When Mary and Robert had a daughter, Iris, they kept a bag packed for the crossing to Dublin.',
      ],
    },
    {
      record: 'cabinet', title: 'In the cabinetmaker’s workshop',
      story: 'Sidney Rowe charged separately for the brass handles. The drawers themselves took two days, judging by the dates in his ledger.',
      paragraphs: [
        'His daughter Lydia was four that year. Later, in Bristol, she kept her nursing badges in a little oak box with the same narrow joints her father used on his drawers.',
        'Lydia’s son Robin passed the box to Eliza Bennett. It now holds a photograph from Julian Alder’s side of the family, the one with six people on a doorstep in Bath.',
      ],
    },
  ];

  // Occupation alone doesn't establish a workplace. These towns are named in
  // the illustrated stories or their records. Keep undated work out of the timeline.
  for (const [id, place, label] of [
    ['alfred-mercer', 'Swansea', 'Swansea dockyard'],
    ['patrick-keane', 'Dublin', 'Dublin'],
    ['alice-byrne', 'Dublin', 'Dublin'],
    ['james-vale', 'Liverpool', 'Liverpool station'],
    ['sidney-rowe', 'Bath', 'Workshop in Bath'],
  ]) {
    byId.get(id).workplace = { place, label };
  }

  // Short details from the chapters, including relatives who appear in the
  // story but aren't subjects of the artefact itself.
  const storyNotes = {
    portrait: {
      'arthur-alder': 'Arthur kept a photograph of six people on a Bath doorstep with the proofs he brought home from the print shop.',
      'peter-alder': 'Peter took his father’s photograph to the bindery and slipped it inside a family album.',
      'julian-alder': 'Julian designs books. When he took an old family print out of an album to scan it, he found its outline in the paper.',
    },
    workshop: {
      'alfred-mercer': 'Alfred was already a shipwright at the age of 23. His name appears on the Swansea dockyard roll for 1917.',
      'beatrice-lane': 'Beatrice grew up in Swansea with Alfred Mercer. They moved to Sydney in 1959.',
      'owen-mercer': 'Owen worked as a mechanic. He could hear when a bearing was starting to wear by listening to the pitch of a motor.',
      'alice-mercer': 'Every Thursday, Alice cleared the front room for a row of little chairs and taught music until dark.',
    },
    household: {
      'patrick-keane': 'Patrick set type in Dublin. He read his proofs at the same table where Alice Byrne cut dress patterns.',
      'alice-byrne': 'Alice made dresses in Dublin. She shared her cutting table with Patrick Keane, who used it to read proofs.',
      'mary-keane': 'Mary remembered her father bringing home scraps of paper with backwards letters printed in black ink.',
      'james-vale': 'James was a stationmaster in Liverpool. His son Robert grew up beside the station.',
      'robert-vale': 'Robert grew up beside the Liverpool station where his father worked. He and Mary kept a bag packed for trips to Dublin.',
    },
    cabinet: {
      'sidney-rowe': 'Sidney made furniture in Bath. His 1932 ledger lists two oak drawers and a separate charge for their brass handles.',
      'lydia-rowe': 'Lydia kept her nursing badges in a small oak box with the same narrow joints her father used in his drawers.',
      'robin-bennett': 'Robin passed an oak box that had belonged to his mother, Lydia, on to his daughter Eliza.',
      'eliza-bennett': 'Eliza received an oak box from her father, Robin. It now holds a photograph from Julian’s family.',
    },
  };

  const reference = generations[0][0];
  function relationshipToReference(person) {
    if (person === reference) return '';
    // The first row is a sibling pair. Every other row is a direct ancestral generation.
    if (person.generation === 1) return 'Sibling';
    if (person.generation === 2) return 'Parent';
    if (person.generation === 3) return 'Grandparent';
    if (person.generation === 4) return 'Great-grandparent';
    return `${person.generation - 3}× great-grandparent`;
  }

  function biography(person) {
    const first = person.name.split(' ')[0];
    const job = person.occupation.toLowerCase();
    const article = /^[aeiou]/.test(job) ? 'an' : 'a';
    const work = person.died ? 'worked as' : 'is';
    const intro = `${first} was born in ${person.place} in ${person.born} and ${work} ${article} ${job}.`;
    const moves = person.events.filter(event => event.type === 'Moved');
    if (moves.length) {
      const last = moves.at(-1);
      const verb = person.events.some(event => event.year < last.year && event.place === last.place) ? 'returned' : 'moved';
      return `${intro} In ${last.year}, ${first} ${verb} to ${last.place}.`;
    }
    const child = person.children[0];
    if (child?.occupation === person.occupation) {
      return `${intro} Their child ${child.name} followed the same trade.`;
    }
    return intro;
  }

  for (const person of people) {
    person.relationship = relationshipToReference(person);
    person.records = records.filter(record => record.personIds.includes(person.id));
    person.chapter = chapters.find(chapter => storyNotes[chapter.record]?.[person.id]);
    person.biography = person.chapter ? storyNotes[person.chapter.record][person.id] : biography(person);
  }

  const places = regions.flatMap(region => {
    const residents = new Set();
    const towns = region.towns.map(([name, area, coordinates, offset = [0, 0]]) => {
      const links = people.flatMap(person => {
        const events = person.events.filter(event => event.place === name);
        const workplace = person.workplace?.place === name ? person.workplace : null;
        if (!events.length && !workplace) return [];
        residents.add(person);
        return [{ person, events, workplace }];
      }).sort((a, b) => (a.events[0]?.year ?? Infinity) - (b.events[0]?.year ?? Infinity));
      return { id: name, name, region: area, coordinates, offset, links,
        records: records.filter(record => record.place === name) };
    });
    region.count = residents.size;
    region.towns = towns;
    return towns;
  });

  return { people, generations, branches, byId, regions, places, records, chapters, reference };
})();
