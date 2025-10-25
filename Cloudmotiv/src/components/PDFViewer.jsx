import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Document } from 'react-pdf';
import PdfPageWithLayer from './PdfPageWithLayer';
import { getReferenceMapping } from '../utils/highlightUtils';
import annotationsStore from '../store/annotationsStore';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';

const PDFViewer = ({ highlightText, onTextFound }) => {
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scale, setScale] = useState(1.0);
  const [textIndexes, setTextIndexes] = useState(new Map());
  const containerRef = useRef(null);

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
    setLoading(false);
    setError(null);
  };

  const onDocumentLoadError = (error) => {
    console.error('Error loading PDF:', error);
    setError('Failed to load PDF document');
    setLoading(false);
  };

  const handlePageLoad = useCallback((pageNum, textIndex) => {
    setTextIndexes(prev => new Map(prev).set(pageNum, textIndex));
  }, []);

  const handleTextFound = useCallback((found) => {
    if (onTextFound) {
      onTextFound(found);
    }
  }, [onTextFound]);

  // Scroll to specific page
  const scrollToPage = useCallback((targetPage) => {
    if (targetPage >= 1 && targetPage <= numPages) {
      setPageNumber(targetPage);
      
      // Smooth scroll to the page container
      setTimeout(() => {
        if (containerRef.current) {
          containerRef.current.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
        }
      }, 500); // Increased timeout to allow page to render
    }
  }, [numPages]);

  // Handle reference highlighting
  const highlightReference = useCallback((refId) => {
    const mapping = getReferenceMapping(refId);
    if (mapping) {
      // First try to find on the hinted page
      if (mapping.pageHint && mapping.pageHint <= numPages) {
        setPageNumber(mapping.pageHint);
        
        // Scroll to the page and then scroll to highlight
        setTimeout(() => {
          if (containerRef.current) {
            containerRef.current.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'center' 
            });
          }
        }, 300);
        
        // Additional scroll to highlight after highlighting is rendered
        setTimeout(() => {
          const highlightElement = document.querySelector('.pdf-highlight');
          if (highlightElement) {
            highlightElement.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'center' 
            });
          }
        }, 800);
      }
      
      // The highlighting will be handled by the PdfPageWithLayer component
      // when highlightText prop changes
    }
  }, [numPages]);

  // Expose methods to parent component
  useEffect(() => {
    if (window.pdfViewerRef) {
      window.pdfViewerRef.current = {
        scrollToPage,
        highlightReference,
        getCurrentPage: () => pageNumber,
        getTotalPages: () => numPages,
        setScale: (newScale) => setScale(Math.max(0.5, Math.min(3.0, newScale)))
      };
    }
  }, [scrollToPage, highlightReference, pageNumber, numPages]);

  const zoomIn = () => setScale(prev => Math.min(3.0, prev + 0.2));
  const zoomOut = () => setScale(prev => Math.max(0.5, prev - 0.2));
  const resetZoom = () => setScale(1.0);

  return (
    <div className="pdf-viewer">
      <div className="pdf-controls">
        <div className="page-controls">
          <button 
            onClick={() => setPageNumber(Math.max(1, pageNumber - 1))}
            disabled={pageNumber <= 1 || loading}
          >
            Previous
          </button>
          <span style={{color: 'white'}}>
            {loading ? 'Loading...' : `Page ${pageNumber} of ${numPages}`}
          </span>
          <button 
            onClick={() => setPageNumber(Math.min(numPages, pageNumber + 1))}
            disabled={pageNumber >= numPages || loading}
          >
            Next
          </button>
        </div>
        
        <div className="zoom-controls">
          <button onClick={zoomOut} disabled={loading}>-</button>
          <span style={{color: 'white'}}>{Math.round(scale * 100)}%</span>
          <button onClick={zoomIn} disabled={loading}>+</button>
          <button onClick={resetZoom} disabled={loading}>Reset</button>
        </div>
      </div>
      
      <div 
        ref={containerRef}
        className="pdf-container" 
        style={{ position: 'relative', color: 'white' }}
      >
        {error ? (
          <div className="pdf-error">
            <p>Error: {error}</p>
            <p>Please check if the PDF file exists.</p>
          </div>
        ) : (
          <Document
            file="/sample-report.pdf"
            onLoadSuccess={onDocumentLoadSuccess}
            onLoadError={onDocumentLoadError}
            loading={
              <div className="pdf-loading">
                <p>Loading PDF...</p>
              </div>
            }
          >
            <PdfPageWithLayer
              pageNumber={pageNumber}
              scale={scale}
              width={600 * scale}
              highlightText={highlightText}
              onTextFound={handleTextFound}
              onPageLoad={handlePageLoad}
            />
          </Document>
        )}
      </div>
    </div>
  );
};

export default PDFViewer;
