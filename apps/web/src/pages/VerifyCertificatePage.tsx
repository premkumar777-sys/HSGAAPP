import { useCallback } from 'react';
import { useParams } from 'react-router';

import emblem from '@/assets/hsga-emblem.png';
import { LoadingState } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { certificateService } from '@/services/certificateService';

const longDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Public page opened by a certificate's QR code. No sign-in. Shows only
 * what is printed on the certificate and whether it is still valid.
 */
export function VerifyCertificatePage() {
  const { token = '' } = useParams();
  const fetch = useCallback(() => certificateService.verify(token), [token]);
  const { data, loading, error } = useServiceData(fetch, 'Unable to check the certificate right now.');

  return (
    <main className="login-page">
      <div className="login-card verify-card">
        <div className="login-brand">
          <img src={emblem} alt="HSGA Telangana emblem" />
          <h1>Certificate verification</h1>
          <p>Hindustan Scouts &amp; Guides Association · Telangana State Branch</p>
        </div>
        <div className="card">
          <div className="card-body">
            {loading ? (
              <LoadingState />
            ) : error ? (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            ) : !data ? (
              <div className="verify-result verify-bad" role="status">
                <h2>Not found</h2>
                <p>
                  No issued certificate matches this code. Check that the whole QR code was scanned. If it still does
                  not match, the certificate may not be genuine.
                </p>
              </div>
            ) : (
              <div className={`verify-result ${data.status === 'issued' ? 'verify-good' : 'verify-bad'}`} role="status">
                <h2>{data.status === 'issued' ? 'Valid certificate' : 'This certificate has been revoked'}</h2>
                {data.status === 'revoked' ? (
                  <p>
                    {data.replaced
                      ? 'It was replaced by a corrected certificate with a new number. Ask the holder for the new one.'
                      : `It was withdrawn on ${data.revokedOn ? longDate(data.revokedOn) : 'an earlier date'} and is no longer valid.`}
                  </p>
                ) : null}
                <dl className="verify-details">
                  <div>
                    <dt>Certificate</dt>
                    <dd>{data.title}</dd>
                  </div>
                  <div>
                    <dt>Awarded to</dt>
                    <dd>{data.memberName}</dd>
                  </div>
                  <div>
                    <dt>Level</dt>
                    <dd>{data.levelName}</dd>
                  </div>
                  <div>
                    <dt>Certificate number</dt>
                    <dd>{data.certificateNumber}</dd>
                  </div>
                  <div>
                    <dt>Issued on</dt>
                    <dd>{longDate(data.issuedOn)}</dd>
                  </div>
                  <div>
                    <dt>Issued by</dt>
                    <dd>{data.organisationName}</dd>
                  </div>
                </dl>
                <p className="muted small">
                  Compare these details with the printed certificate. They should match exactly.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
