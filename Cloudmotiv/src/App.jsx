import { useState, useRef, useEffect } from 'react'
import PDFViewer from './components/PDFViewer'
import AnalysisText from './components/AnalysisText'
import './App.css'

function App() {
  const [highlightText, setHighlightText] = useState('')
  const [textFound, setTextFound] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const pdfViewerRef = useRef(null)

  const handleReferenceClick = (searchText, pageHint) => {
    setHighlightText(searchText)
    setTextFound(false)
    
    // Scroll to the specific page if available
    if (pageHint && pdfViewerRef.current) {
      pdfViewerRef.current.scrollToPage(pageHint)
      
      // Additional scroll to highlight after a delay
      setTimeout(() => {
        const highlightElement = document.querySelector('.pdf-highlight')
        if (highlightElement) {
          highlightElement.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          })
        }
      }, 1000)
    }
  }

  const handleTextFound = (found) => {
    setTextFound(found)
  }

  const clearHighlight = () => {
    setHighlightText('')
    setTextFound(false)
  }

  // Set up global reference for PDF viewer
  useEffect(() => {
    window.pdfViewerRef = pdfViewerRef
  }, [])

  return (
    <div className="app">
      <header className="app-header">
        <h1>Maersk Q2 2025 Interim Report Analysis</h1>
        <div className="highlight-status">
          {highlightText && (
            <div className="status-message">
              <span>Highlighting: "{highlightText}"</span>
              {textFound ? (
                <span className="found">✓ Text found and highlighted</span>
              ) : (
                <span className="not-found">✗ Text not found</span>
              )}
              <button onClick={clearHighlight} className="clear-btn">
                Clear Highlight
              </button>
            </div>
          )}
        </div>
      </header>
      
      <div className="main-content">
        <div className="pdf-section">
          <PDFViewer 
            highlightText={highlightText}
            onTextFound={handleTextFound}
          />
        </div>
        
        <div className="analysis-section">
          <AnalysisText onReferenceClick={handleReferenceClick} />
        </div>
      </div>
    </div>
  )
}

export default App
