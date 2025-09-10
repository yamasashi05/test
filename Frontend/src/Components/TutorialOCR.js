import React, { useState, useRef } from 'react';

import step1 from '../TutorialOCR/Step1.jpg';
import step2 from '../TutorialOCR/Step2.jpg';
import step3 from '../TutorialOCR/Step3.jpg';
import step4 from '../TutorialOCR/Step4.jpg';
import step5 from '../TutorialOCR/Step5.jpg';
import step6 from '../TutorialOCR/Step6.jpg';
import step7 from '../TutorialOCR/Step7.jpg';
import step8 from '../TutorialOCR/Step8.jpg';
import step9 from '../TutorialOCR/Step9.jpg';
import step10 from '../TutorialOCR/Step10.jpg';

const TutorialOCR = ({ onClose }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const images = [step1, step2, step3, step4, step5, step6, step7, step8, step9, step10];

  const goToPrevious = () => {
    setCurrentStep((prev) => (prev > 0 ? prev - 1 : prev));
  };

  const goToNext = () => {
    setCurrentStep((prev) => (prev < images.length - 1 ? prev + 1 : prev));
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, overflow: 'hidden', padding: '2.5vw 2.5vw 2.5vw 5vw' }}>
      <div style={{ backgroundColor: '#fff', padding: '1.5rem', borderRadius: '0.5rem', boxShadow: '0 4px 6px rgba(0,0,0,0.1)', maxWidth: '80%', width: '80%', maxHeight: '90vh', overflow: 'hidden', margin: '0 auto' }}>
        <h3 style={{ fontWeight: 'bold', fontSize: '1.125rem', marginBottom: '1rem', textAlign: 'center' }}>Tutorial: วิธีใช้หน้า OCR</h3>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
          <div style={{ position: 'relative', textAlign: 'center' }}>
            <img
              src={images[currentStep]}
              alt={`Step ${currentStep + 1}`}
              style={{
                width: '100%',
                maxWidth: '90vw',
                height: 'auto',
                border: '1px solid #ddd',
                borderRadius: '4px',
                maxHeight: '70vh',
                objectFit: 'contain'
              }}
            />
            <div style={{ position: 'absolute', top: '10px', left: '10px', fontSize: '24px', fontWeight: 'bold', color: 'red' }}>
              {currentStep + 1}
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem', width: '100%', maxWidth: '90vw' }}>
            <button
              onClick={goToPrevious}
              style={{ backgroundColor: '#3b82f6', color: '#fff', padding: '0.5rem 1rem', borderRadius: '0.25rem', cursor: 'pointer', marginRight: '1rem', fontSize: '1rem' }}
              disabled={currentStep === 0}
            >
              ←
            </button>
            <button
              onClick={goToNext}
              style={{ backgroundColor: '#3b82f6', color: '#fff', padding: '0.5rem 1rem', borderRadius: '0.25rem', cursor: 'pointer', marginLeft: '1rem', fontSize: '1rem' }}
              disabled={currentStep === images.length - 1}
            >
              →
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
          <button
            style={{ backgroundColor: '#3b82f6', color: '#fff', padding: '0.5rem 1rem', borderRadius: '0.25rem', cursor: 'pointer', fontSize: '1rem' }}
            onClick={onClose}
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

export default TutorialOCR;