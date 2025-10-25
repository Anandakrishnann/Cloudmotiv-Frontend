import debounce from 'debounce';

/**
 * In-memory store for PDF annotations and highlights
 */

class AnnotationsStore {
  constructor() {
    this.annotations = new Map(); // pageNumber -> annotations array
    this.listeners = new Set();
    this.loadFromStorage();
    
    // Debounced save to localStorage
    this.saveToStorage = debounce(this._saveToStorage.bind(this), 500);
  }
  
  /**
   * Add a highlight annotation
   * @param {Object} annotation - Annotation object
   */
  addAnnotation(annotation) {
    const pageNumber = annotation.pageNumber;
    if (!this.annotations.has(pageNumber)) {
      this.annotations.set(pageNumber, []);
    }
    
    const pageAnnotations = this.annotations.get(pageNumber);
    pageAnnotations.push({
      id: annotation.id || this.generateId(),
      pageNumber: pageNumber,
      rect: annotation.rect,
      text: annotation.text,
      color: annotation.color || '#ff6b6b',
      type: annotation.type || 'highlight',
      createdAt: new Date().toISOString(),
      ...annotation
    });
    
    this.notifyListeners();
    this.saveToStorage();
  }
  
  /**
   * Remove an annotation by ID
   * @param {string} id - Annotation ID
   */
  removeAnnotation(id) {
    for (const [pageNumber, annotations] of this.annotations.entries()) {
      const index = annotations.findIndex(ann => ann.id === id);
      if (index !== -1) {
        annotations.splice(index, 1);
        this.notifyListeners();
        this.saveToStorage();
        break;
      }
    }
  }
  
  /**
   * Clear all annotations for a page
   * @param {number} pageNumber - Page number
   */
  clearPageAnnotations(pageNumber) {
    this.annotations.delete(pageNumber);
    this.notifyListeners();
    this.saveToStorage();
  }
  
  /**
   * Clear all annotations
   */
  clearAllAnnotations() {
    this.annotations.clear();
    this.notifyListeners();
    this.saveToStorage();
  }
  
  /**
   * Get annotations for a specific page
   * @param {number} pageNumber - Page number
   * @returns {Array} Annotations array
   */
  getPageAnnotations(pageNumber) {
    return this.annotations.get(pageNumber) || [];
  }
  
  /**
   * Get all annotations
   * @returns {Array} All annotations
   */
  getAllAnnotations() {
    const allAnnotations = [];
    for (const annotations of this.annotations.values()) {
      allAnnotations.push(...annotations);
    }
    return allAnnotations;
  }
  
  /**
   * Find annotations by text
   * @param {string} text - Text to search for
   * @returns {Array} Matching annotations
   */
  findAnnotationsByText(text) {
    const matches = [];
    for (const annotations of this.annotations.values()) {
      for (const annotation of annotations) {
        if (annotation.text && annotation.text.toLowerCase().includes(text.toLowerCase())) {
          matches.push(annotation);
        }
      }
    }
    return matches;
  }
  
  /**
   * Subscribe to store changes
   * @param {Function} listener - Change listener function
   * @returns {Function} Unsubscribe function
   */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  
  /**
   * Notify all listeners of changes
   */
  notifyListeners() {
    this.listeners.forEach(listener => {
      try {
        listener(this.getAllAnnotations());
      } catch (error) {
        console.error('Error in annotation store listener:', error);
      }
    });
  }
  
  /**
   * Generate unique ID for annotations
   * @returns {string} Unique ID
   */
  generateId() {
    return `annotation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
  
  /**
   * Save annotations to localStorage
   */
  _saveToStorage() {
    try {
      const data = {
        annotations: Array.from(this.annotations.entries()),
        version: '1.0',
        timestamp: new Date().toISOString()
      };
      localStorage.setItem('pdf_annotations', JSON.stringify(data));
    } catch (error) {
      console.error('Error saving annotations to localStorage:', error);
    }
  }
  
  /**
   * Load annotations from localStorage
   */
  loadFromStorage() {
    try {
      const data = localStorage.getItem('pdf_annotations');
      if (data) {
        const parsed = JSON.parse(data);
        if (parsed.annotations && Array.isArray(parsed.annotations)) {
          this.annotations = new Map(parsed.annotations);
        }
      }
    } catch (error) {
      console.error('Error loading annotations from localStorage:', error);
      this.annotations = new Map();
    }
  }
  
  /**
   * Export annotations as JSON
   * @returns {string} JSON string
   */
  exportAnnotations() {
    return JSON.stringify({
      annotations: Array.from(this.annotations.entries()),
      version: '1.0',
      timestamp: new Date().toISOString()
    }, null, 2);
  }
  
  /**
   * Import annotations from JSON
   * @param {string} jsonData - JSON string
   * @returns {boolean} Success status
   */
  importAnnotations(jsonData) {
    try {
      const parsed = JSON.parse(jsonData);
      if (parsed.annotations && Array.isArray(parsed.annotations)) {
        this.annotations = new Map(parsed.annotations);
        this.notifyListeners();
        this.saveToStorage();
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error importing annotations:', error);
      return false;
    }
  }
}

// Create singleton instance
const annotationsStore = new AnnotationsStore();

export default annotationsStore;
