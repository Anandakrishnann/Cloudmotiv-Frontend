import debounce from 'debounce';

/**
 * Utility functions for PDF text highlighting and coordinate mapping
 */

/**
 * Get text content from a PDF page and build an index
 * @param {Object} page - PDF.js page object
 * @param {number} scale - Scale factor for coordinate conversion
 * @returns {Object} Text index with items and bounding boxes
 */
export const getTextIndexForPage = async (page, scale = 1.0) => {
  try {
    const textContent = await page.getTextContent();
    const viewport = page.getViewport({ scale });
    
    const textItems = textContent.items.map((item, index) => {
      // Calculate bounding box from transform matrix
      const transform = item.transform;
      const x = transform[4];
      const y = transform[5];
      const width = item.width;
      const height = item.height;
      
      return {
        id: index,
        text: item.str,
        x: x,
        y: y,
        width: width,
        height: height,
        transform: transform,
        fontName: item.fontName,
        fontSize: item.height
      };
    });
    
    return {
      items: textItems,
      viewport: viewport,
      pageNumber: page.pageNumber
    };
  } catch (error) {
    console.error('Error getting text content:', error);
    return { items: [], viewport: null, pageNumber: 0 };
  }
};

/**
 * Find text matches on a page and return bounding rectangles
 * @param {Object} textIndex - Text index from getTextIndexForPage
 * @param {string} searchText - Text to search for
 * @param {Object} options - Search options
 * @returns {Array} Array of highlight rectangles
 */
export const findMatchesOnPage = (textIndex, searchText, options = {}) => {
  const {
    caseSensitive = false,
    wholeWord = false,
    fuzzy = true
  } = options;
  
  if (!textIndex || !textIndex.items || textIndex.items.length === 0) {
    return [];
  }
  
  const searchTerm = caseSensitive ? searchText : searchText.toLowerCase();
  const matches = [];
  
  // Concatenate all text items to search across runs
  const fullText = textIndex.items.map(item => item.text).join(' ');
  const searchInText = caseSensitive ? fullText : fullText.toLowerCase();
  
  let searchIndex = 0;
  while (searchIndex < searchInText.length) {
    const matchIndex = searchInText.indexOf(searchTerm, searchIndex);
    if (matchIndex === -1) break;
    
    // Find which text items contain this match
    const matchEnd = matchIndex + searchTerm.length;
    const matchingItems = findItemsForTextRange(textIndex.items, matchIndex, matchEnd);
    
    if (matchingItems.length > 0) {
      const rect = calculateBoundingRect(matchingItems, textIndex.viewport);
      matches.push({
        id: `match_${matches.length}`,
        pageNumber: textIndex.pageNumber,
        rect: rect,
        text: searchText,
        items: matchingItems
      });
    }
    
    searchIndex = matchIndex + 1;
  }
  
  return matches;
};

/**
 * Find text items that contain a specific text range
 * @param {Array} items - Text items array
 * @param {number} startIndex - Start character index
 * @param {number} endIndex - End character index
 * @returns {Array} Matching text items
 */
const findItemsForTextRange = (items, startIndex, endIndex) => {
  let currentIndex = 0;
  const matchingItems = [];
  
  for (const item of items) {
    const itemStart = currentIndex;
    const itemEnd = currentIndex + item.text.length;
    
    // Check if this item overlaps with our search range
    if (itemStart < endIndex && itemEnd > startIndex) {
      matchingItems.push({
        ...item,
        matchStart: Math.max(0, startIndex - itemStart),
        matchEnd: Math.min(item.text.length, endIndex - itemStart)
      });
    }
    
    currentIndex = itemEnd + 1; // +1 for space between items
  }
  
  return matchingItems;
};

/**
 * Calculate bounding rectangle for a set of text items
 * @param {Array} items - Text items
 * @param {Object} viewport - PDF viewport
 * @returns {Object} Bounding rectangle
 */
const calculateBoundingRect = (items, viewport) => {
  if (items.length === 0) return null;
  
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  
  items.forEach(item => {
    minX = Math.min(minX, item.x);
    minY = Math.min(minY, item.y);
    maxX = Math.max(maxX, item.x + item.width);
    maxY = Math.max(maxY, item.y + item.height);
  });
  
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    pageWidth: viewport.width,
    pageHeight: viewport.height
  };
};

/**
 * Convert PDF coordinates to DOM coordinates
 * @param {Object} rect - PDF rectangle
 * @param {Object} containerRect - Container DOM rectangle
 * @param {number} scale - Scale factor
 * @returns {Object} DOM rectangle
 */
export const pdfToDomCoordinates = (rect, containerRect, scale = 1.0) => {
  return {
    left: rect.x * scale,
    top: rect.y * scale,
    width: rect.width * scale,
    height: rect.height * scale
  };
};

/**
 * Normalize text for fuzzy matching
 * @param {string} text - Text to normalize
 * @returns {string} Normalized text
 */
export const normalizeText = (text) => {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ') // Replace punctuation with spaces
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
};

/**
 * Create a debounced search function
 * @param {Function} searchFn - Search function to debounce
 * @param {number} delay - Debounce delay in ms
 * @returns {Function} Debounced search function
 */
export const createDebouncedSearch = (searchFn, delay = 300) => {
  return debounce(searchFn, delay);
};

/**
 * Reference mapping for analysis text
 */
export const REFERENCE_MAPPINGS = {
  1: {
    pageHint: 3,
    searchText: "EBITDA",
    description: "EBITDA increase (USD 2.3 bn vs USD 2.1 bn prior year)"
  },
  2: {
    pageHint: 5,
    searchText: "EBITDA",
    description: "EBITDA rise driven by higher revenue and cost control"
  },
  3: {
    pageHint: 15,
    searchText: "Gain on sale of non-current assets",
    description: "Gain on sale of non-current assets USD 25 m"
  }
};

/**
 * Get reference mapping by ID
 * @param {number} refId - Reference ID
 * @returns {Object|null} Reference mapping
 */
export const getReferenceMapping = (refId) => {
  return REFERENCE_MAPPINGS[refId] || null;
};
