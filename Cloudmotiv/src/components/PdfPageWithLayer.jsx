import React, { useState, useEffect, useRef } from 'react';
import { Page } from 'react-pdf';
import { getTextIndexForPage, findMatchesOnPage, pdfToDomCoordinates } from '../utils/highlightUtils';
import annotationsStore from '../store/annotationsStore';

/**
 * Individual PDF page component with highlighting layer
 */
const PdfPageWithLayer = ({ 
  pageNumber, 
  scale = 1.0, 
  width = 600,
  highlightText = '',
  onTextFound = null,
  onPageLoad = null
}) => {
  const [textIndex, setTextIndex] = useState(null);
  const [highlights, setHighlights] = useState([]);
  const [annotations, setAnnotations] = useState([]);
  const pageRef = useRef(null);
  const containerRef = useRef(null);

  // Load text index when page loads
  const handlePageLoadSuccess = async (page) => {
    try {
      const index = await getTextIndexForPage(page, scale);
      setTextIndex(index);
      
      if (onPageLoad) {
        onPageLoad(pageNumber, index);
      }
    } catch (error) {
      console.error('Error loading page text index:', error);
    }
  };

  // Find highlights when highlightText changes
  useEffect(() => {
    if (textIndex && highlightText) {
      const matches = findMatchesOnPage(textIndex, highlightText, {
        caseSensitive: false,
        fuzzy: true
      });
      
      setHighlights(matches);
      
      if (onTextFound) {
        onTextFound(matches.length > 0);
      }
    } else {
      setHighlights([]);
    }
  }, [textIndex, highlightText, onTextFound]);

  // Load annotations for this page
  useEffect(() => {
    const pageAnnotations = annotationsStore.getPageAnnotations(pageNumber);
    setAnnotations(pageAnnotations);

    // Subscribe to annotation changes
    const unsubscribe = annotationsStore.subscribe((allAnnotations) => {
      const pageAnnotations = allAnnotations.filter(ann => ann.pageNumber === pageNumber);
      setAnnotations(pageAnnotations);
    });

    return unsubscribe;
  }, [pageNumber]);

  // Render highlight overlays with text
  const renderHighlights = () => {
    if (!containerRef.current || highlights.length === 0) return null;

    const containerRect = containerRef.current.getBoundingClientRect();
    
    return highlights.map((highlight, index) => {
      const domRect = pdfToDomCoordinates(highlight.rect, containerRect, scale);
      
      // Calculate more accurate dimensions based on text content
      const textLength = highlight.text.length;
      const estimatedFontSize = Math.max(8, Math.min(16, domRect.width / textLength * 1.2));
      const estimatedHeight = Math.max(12, estimatedFontSize * 1.2);
      
      return (
        <div
          key={`highlight_${index}`}
          className="pdf-highlight"
          style={{
            position: 'absolute',
            left: `${domRect.left}px`,
            top: `${domRect.top}px`,
            width: `${domRect.width}px`,
            height: `${estimatedHeight}px`,
            backgroundColor: 'rgba(255, 107, 107, 0.8)',
            border: '1px solid #ff4757',
            borderRadius: '2px',
            pointerEvents: 'none',
            zIndex: 10,
            boxShadow: '0 0 4px rgba(255, 107, 107, 0.6)',
            animation: 'highlightPulse 0.5s ease-in-out',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            fontSize: `${estimatedFontSize}px`,
            fontWeight: 'bold',
            color: 'white',
            textShadow: '1px 1px 1px rgba(0,0,0,0.8)',
            padding: '1px 3px',
            textAlign: 'left',
            lineHeight: 1.1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontFamily: 'monospace'
          }}
          title={highlight.text}
        >
          {highlight.text}
        </div>
      );
    });
  };

  // Render annotation overlays
  const renderAnnotations = () => {
    if (!containerRef.current || annotations.length === 0) return null;

    const containerRect = containerRef.current.getBoundingClientRect();
    
    return annotations.map((annotation) => {
      const domRect = pdfToDomCoordinates(annotation.rect, containerRect, scale);
      
      return (
        <div
          key={annotation.id}
          className="pdf-annotation"
          style={{
            position: 'absolute',
            left: `${domRect.left}px`,
            top: `${domRect.top}px`,
            width: `${domRect.width}px`,
            height: `${domRect.height}px`,
            backgroundColor: annotation.color || 'rgba(255, 107, 107, 0.7)',
            border: `2px solid ${annotation.color || '#ff4757'}`,
            borderRadius: '4px',
            pointerEvents: 'auto',
            zIndex: 15,
            cursor: 'pointer'
          }}
          title={annotation.text}
          onClick={() => {
            console.log('Annotation clicked:', annotation);
            // Could show tooltip or edit dialog here
          }}
        />
      );
    });
  };

  return (
    <div 
      ref={containerRef}
      className="pdf-page-container"
      style={{ 
        position: 'relative',
        display: 'inline-block',
        margin: '0 auto'
      }}
    >
      <Page
        ref={pageRef}
        pageNumber={pageNumber}
        width={width}
        onLoadSuccess={handlePageLoadSuccess}
        renderTextLayer={false}
        renderAnnotationLayer={false}
      />
      
      {/* Highlight overlays */}
      {renderHighlights()}
      
      {/* Annotation overlays */}
      {renderAnnotations()}
      
      {/* Debug info (only in development) */}
      {process.env.NODE_ENV === 'development' && textIndex && (
        <div 
          style={{
            position: 'absolute',
            top: '-30px',
            left: '0',
            fontSize: '12px',
            color: '#666',
            background: 'rgba(255,255,255,0.8)',
            padding: '2px 6px',
            borderRadius: '3px'
          }}
        >
          Page {pageNumber} | {textIndex.items.length} text items | {highlights.length} highlights
        </div>
      )}
    </div>
  );
};

export default PdfPageWithLayer;
