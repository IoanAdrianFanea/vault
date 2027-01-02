/*
The phone's fixed bottom bar: Take photo opens the camera, and the photos go to
the Upload page to be sent.
*/

import { useRef, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../ui';
import { setPendingUploads } from '../../../utils/pendingUploads';

export function TakePhotoBar() {
  const navigate = useNavigate();
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handlePhotosTaken = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setPendingUploads(files);
    navigate('/upload');
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-bulkbar border-t border-line bg-canvas px-4 pb-5 pt-3">
      <Button
        variant="dark"
        icon="photo_camera"
        onClick={() => cameraInputRef.current?.click()}
        className="w-full max-md:h-12"
      >
        Take photo
      </Button>
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        onChange={handlePhotosTaken}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  );
}
