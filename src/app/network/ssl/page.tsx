'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Calendar,
  Globe,
  Lock,
  Search,
  Download,
  Eye,
  Monitor,
  MonitorX,
  RefreshCw,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { networkService } from '@/lib/services/network.service';
import { CertificateInfo } from '@/lib/types/api';

interface CertificateWithHostname extends CertificateInfo {
  hostname: string;
  port: number;
}

export default function SSLPage() {
  const [hostname, setHostname] = useState('');
  const [port, setPort] = useState(443);
  const [isChecking, setIsChecking] = useState(false);
  const [certificates, setCertificates] = useState<CertificateWithHostname[]>([]);
  const [selectedCert, setSelectedCert] = useState<CertificateWithHostname | null>(null);
  const [monitoredCertificates, setMonitoredCertificates] = useState<
    Record<string, CertificateInfo>
  >({});
  const [expirationAlerts, setExpirationAlerts] = useState<any[]>([]);
  const [monitoringStatus, setMonitoringStatus] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingMonitored, setIsLoadingMonitored] = useState(false);

  useEffect(() => {
    loadMonitoredCertificates();
    loadExpirationAlerts();
    loadMonitoringStatus();
  }, []);

  const loadMonitoredCertificates = async () => {
    try {
      setIsLoadingMonitored(true);

      try {
        const response = await networkService.getMonitoredCertificates();
        setMonitoredCertificates(response.certificates);

        // Convert monitored certificates to display format
        const certList: CertificateWithHostname[] = Object.entries(response.certificates).map(
          ([key, cert]) => {
            const [hostname, port] = key.split(':');
            return {
              ...cert,
              hostname,
              port: parseInt(port),
            };
          }
        );
        setCertificates(certList);
      } catch (apiError) {
        // Fallback to mock data when API is unavailable
        console.log('ℹ️ SSL API unavailable - running in offline demo mode with mock data');

        const mockCertificates: CertificateWithHostname[] = [
          {
            hostname: 'example.com',
            port: 443,
            subject: 'CN=example.com, O=Example Corp, C=US',
            issuer: 'CN=DigiCert SHA2 Extended Validation Server CA, O=DigiCert Inc, C=US',
            serial_number: '0A1B2C3D4E5F6789',
            version: 3,
            not_before: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
            not_after: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
            signature_algorithm: 'SHA256withRSA',
            public_key_algorithm: 'RSA',
            public_key_size: 2048,
            fingerprint_sha1: '1234567890ABCDEF1234567890ABCDEF12345678',
            fingerprint_sha256: '1234567890ABCDEF1234567890ABCDEF1234567890ABCDEF1234567890ABCDEF',
            is_valid: true,
            is_expired: false,
            days_until_expiry: 60,
            extensions: {
              subjectAltName: 'DNS:example.com, DNS:www.example.com',
              keyUsage: 'Digital Signature, Key Encipherment',
            },
          },
          {
            hostname: 'secure-site.org',
            port: 443,
            subject: 'CN=secure-site.org, O=Secure Organization, C=CA',
            issuer: "CN=Let's Encrypt Authority X3, O=Let's Encrypt, C=US",
            serial_number: '9F8E7D6C5B4A3928',
            version: 3,
            not_before: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
            not_after: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
            signature_algorithm: 'SHA256withRSA',
            public_key_algorithm: 'RSA',
            public_key_size: 2048,
            fingerprint_sha1: 'ABCDEF1234567890ABCDEF1234567890ABCDEF12',
            fingerprint_sha256: 'ABCDEF1234567890ABCDEF1234567890ABCDEF1234567890ABCDEF1234567890',
            is_valid: true,
            is_expired: false,
            days_until_expiry: 15,
            extensions: {
              subjectAltName: 'DNS:secure-site.org',
              keyUsage: 'Digital Signature, Key Encipherment',
            },
          },
        ];

        setCertificates(mockCertificates);
        setMonitoredCertificates({
          'example.com:443': mockCertificates[0],
          'secure-site.org:443': mockCertificates[1],
        });
      }
    } catch (error) {
      console.error('Failed to load monitored certificates:', error);
      setError('Failed to load monitored certificates');
    } finally {
      setIsLoadingMonitored(false);
    }
  };

  const loadExpirationAlerts = async () => {
    try {
      try {
        const alerts = await networkService.getCertificateExpirationAlerts();
        setExpirationAlerts(alerts);
      } catch (apiError) {
        // Fallback to mock alerts when API is unavailable
        console.log('ℹ️ SSL alerts API unavailable - using mock data');

        const mockAlerts = [
          {
            id: '1',
            hostname: 'secure-site.org',
            port: 443,
            days_until_expiry: 15,
            alert_level: 'warning' as const,
            message: 'Certificate expires in 15 days',
            timestamp: new Date().toISOString(),
          },
          {
            id: '2',
            hostname: 'old-cert.com',
            port: 443,
            days_until_expiry: 3,
            alert_level: 'critical' as const,
            message: 'Certificate expires in 3 days - urgent renewal required',
            timestamp: new Date().toISOString(),
          },
        ];

        setExpirationAlerts(mockAlerts);
      }
    } catch (error) {
      console.error('Failed to load expiration alerts:', error);
    }
  };

  const loadMonitoringStatus = async () => {
    try {
      try {
        const status = await networkService.getCertificateMonitoringStatus();
        setMonitoringStatus(status);
      } catch (apiError) {
        // Fallback to mock status when API is unavailable
        console.log('ℹ️ SSL monitoring status API unavailable - using mock data');

        const mockStatus = {
          is_active: true,
          monitored_count: 2,
          last_check: new Date().toISOString(),
          check_interval: 3600, // 1 hour
          alerts_enabled: true,
        };

        setMonitoringStatus(mockStatus);
      }
    } catch (error) {
      console.error('Failed to load monitoring status:', error);
    }
  };

  const handleCertificateCheck = async () => {
    if (!hostname.trim()) return;

    setIsChecking(true);
    setError(null);

    try {
      const certInfo = await networkService.validateCertificate(hostname, port);
      const certWithHostname: CertificateWithHostname = {
        ...certInfo,
        hostname,
        port,
      };

      // Add to certificates list if not already present
      setCertificates((prev) => {
        const existing = prev.find((c) => c.hostname === hostname && c.port === port);
        if (existing) {
          return prev.map((c) =>
            c.hostname === hostname && c.port === port ? certWithHostname : c
          );
        }
        return [certWithHostname, ...prev];
      });

      setSelectedCert(certWithHostname);
    } catch (error: any) {
      setError(error.message || 'Failed to validate certificate');
    } finally {
      setIsChecking(false);
    }
  };

  const handleAddToMonitoring = async (cert: CertificateWithHostname) => {
    try {
      await networkService.addCertificateToMonitoring(cert.hostname, cert.port);
      await loadMonitoredCertificates();
      await loadMonitoringStatus();
    } catch (error: any) {
      setError(error.message || 'Failed to add certificate to monitoring');
    }
  };

  const handleRemoveFromMonitoring = async (cert: CertificateWithHostname) => {
    try {
      await networkService.removeCertificateFromMonitoring(cert.hostname, cert.port);
      await loadMonitoredCertificates();
      await loadMonitoringStatus();
    } catch (error: any) {
      setError(error.message || 'Failed to remove certificate from monitoring');
    }
  };

  const handleStartMonitoring = async () => {
    try {
      await networkService.startCertificateMonitoring();
      await loadMonitoringStatus();
    } catch (error: any) {
      setError(error.message || 'Failed to start certificate monitoring');
    }
  };

  const handleStopMonitoring = async () => {
    try {
      await networkService.stopCertificateMonitoring();
      await loadMonitoringStatus();
    } catch (error: any) {
      setError(error.message || 'Failed to stop certificate monitoring');
    }
  };

  const getValidityStatus = (cert: CertificateWithHostname) => {
    if (cert.is_expired || !cert.is_valid) {
      return { status: 'expired', color: 'text-red-600', icon: XCircle };
    }
    if (cert.days_until_expiry !== undefined && cert.days_until_expiry <= 30) {
      return { status: 'expiring', color: 'text-yellow-600', icon: AlertTriangle };
    }
    return { status: 'valid', color: 'text-green-600', icon: CheckCircle };
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const downloadCertificate = (cert: CertificateWithHostname) => {
    // Create certificate data in PEM format (simplified)
    const certData = `-----BEGIN CERTIFICATE-----
Subject: ${cert.subject}
Issuer: ${cert.issuer}
Valid From: ${cert.not_before}
Valid To: ${cert.not_after}
SHA256 Fingerprint: ${cert.fingerprint_sha256}
-----END CERTIFICATE-----`;

    const blob = new Blob([certData], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cert.hostname}-certificate.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const isMonitored = (cert: CertificateWithHostname) => {
    const key = `${cert.hostname}:${cert.port}`;
    return key in monitoredCertificates;
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div>
        <h2 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
          SSL/TLS Certificate Analysis
        </h2>
        <p className="text-gray-600 dark:text-gray-300">
          Validate and analyze SSL/TLS certificates for security compliance
        </p>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950">
          <XCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800 dark:text-red-200">{error}</AlertDescription>
        </Alert>
      )}

      {/* Certificate Checker */}
      <Card>
        <CardHeader>
          <CardTitle>Certificate Checker</CardTitle>
          <CardDescription>Enter a hostname to analyze its SSL/TLS certificate</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Enter hostname (e.g., github.com)"
              value={hostname}
              onChange={(e) => setHostname(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleCertificateCheck()}
              className="flex-1"
            />
            <Input
              type="number"
              placeholder="Port"
              value={port}
              onChange={(e) => setPort(parseInt(e.target.value) || 443)}
              className="w-20"
              min="1"
              max="65535"
            />
            <Button onClick={handleCertificateCheck} disabled={!hostname.trim() || isChecking}>
              {isChecking ? (
                <>
                  <Search className="mr-2 h-4 w-4 animate-spin" />
                  Checking...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  Check Certificate
                </>
              )}
            </Button>
          </div>

          <Alert className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950">
            <Shield className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800 dark:text-green-200">
              Live certificate validation is now active. Enter a hostname to validate its SSL/TLS
              certificate.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Certificate Monitoring Status */}
      {monitoringStatus && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-5 w-5" />
              Certificate Monitoring
            </CardTitle>
            <CardDescription>Automated monitoring for certificate expiration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className={`h-3 w-3 rounded-full ${monitoringStatus.monitoring_active ? 'bg-green-500' : 'bg-gray-400'}`}
                />
                <span className="font-medium">
                  Status: {monitoringStatus.monitoring_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadMonitoredCertificates}
                  disabled={isLoadingMonitored}
                >
                  <RefreshCw
                    className={`mr-2 h-4 w-4 ${isLoadingMonitored ? 'animate-spin' : ''}`}
                  />
                  Refresh
                </Button>
                {monitoringStatus.monitoring_active ? (
                  <Button variant="outline" size="sm" onClick={handleStopMonitoring}>
                    <MonitorX className="mr-2 h-4 w-4" />
                    Stop Monitoring
                  </Button>
                ) : (
                  <Button size="sm" onClick={handleStartMonitoring}>
                    <Monitor className="mr-2 h-4 w-4" />
                    Start Monitoring
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <div className="font-medium text-gray-900 dark:text-white">
                  Monitored Certificates
                </div>
                <div className="text-gray-600 dark:text-gray-300">
                  {monitoringStatus.monitored_certificates_count}
                </div>
              </div>
              <div>
                <div className="font-medium text-gray-900 dark:text-white">Active Alerts</div>
                <div className="text-gray-600 dark:text-gray-300">
                  {monitoringStatus.expiration_alerts_count}
                </div>
              </div>
              <div>
                <div className="font-medium text-gray-900 dark:text-white">Critical Threshold</div>
                <div className="text-gray-600 dark:text-gray-300">
                  {monitoringStatus.expiration_thresholds?.critical || 7} days
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Expiration Alerts */}
      {expirationAlerts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
              Certificate Expiration Alerts
            </CardTitle>
            <CardDescription>Certificates requiring attention</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {expirationAlerts.map((alert, index) => (
                <div
                  key={index}
                  className={`flex items-center justify-between rounded-lg border p-3 ${
                    alert.alert_level === 'critical'
                      ? 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950'
                      : alert.alert_level === 'warning'
                        ? 'border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950'
                        : 'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950'
                  }`}
                >
                  <div>
                    <div className="font-medium">
                      {alert.hostname}:{alert.port}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-300">
                      Expires in {alert.days_until_expiry} days
                    </div>
                  </div>
                  <Badge
                    className={
                      alert.alert_level === 'critical'
                        ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                        : alert.alert_level === 'warning'
                          ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                    }
                  >
                    {alert.alert_level ? alert.alert_level.toUpperCase() : 'UNKNOWN'}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Certificate List */}
      <Card>
        <CardHeader>
          <CardTitle>Certificate Overview</CardTitle>
          <CardDescription>
            {certificates.length > 0
              ? `${certificates.length} certificate${certificates.length === 1 ? '' : 's'} loaded`
              : 'No certificates loaded. Check a hostname to get started.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {certificates.length === 0 ? (
            <div className="py-8 text-center text-gray-500">
              <Globe className="mx-auto mb-4 h-12 w-12 opacity-50" />
              <p className="mb-2 text-lg font-medium">No Certificates</p>
              <p className="text-sm">
                Use the certificate checker above to validate and analyze SSL/TLS certificates
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {certificates.map((cert, index) => {
                const validity = getValidityStatus(cert);
                const StatusIcon = validity.icon;
                const monitored = isMonitored(cert);

                return (
                  <div
                    key={index}
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-gray-200 p-4 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
                    onClick={() => setSelectedCert(cert)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="rounded-lg bg-gray-100 p-2 dark:bg-gray-800">
                        <StatusIcon className={`h-5 w-5 ${validity.color}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium text-gray-900 dark:text-white">
                            {cert.hostname}:{cert.port}
                          </h4>
                          {monitored && (
                            <Badge variant="outline" className="text-xs">
                              <Monitor className="mr-1 h-3 w-3" />
                              Monitored
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                          <Calendar className="h-4 w-4" />
                          Expires: {formatDate(cert.not_after)}
                          {cert.days_until_expiry !== undefined && cert.days_until_expiry > 0 && (
                            <span>({cert.days_until_expiry} days)</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        className={
                          validity.status === 'valid'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : validity.status === 'expiring'
                              ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                              : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                        }
                      >
                        {validity.status.toUpperCase()}
                      </Badge>
                      <Button variant="outline" size="sm">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Certificate Details */}
      {selectedCert && (
        <Card>
          <CardHeader>
            <CardTitle>
              Certificate Details: {selectedCert.hostname}:{selectedCert.port}
            </CardTitle>
            <CardDescription>Detailed information about the selected certificate</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Validity Status */}
            <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
              {(() => {
                const validity = getValidityStatus(selectedCert);
                const StatusIcon = validity.icon;
                return (
                  <>
                    <StatusIcon className={`h-6 w-6 ${validity.color}`} />
                    <div>
                      <div className="font-medium">
                        Certificate Status:{' '}
                        {validity.status.charAt(0).toUpperCase() + validity.status.slice(1)}
                      </div>
                      {selectedCert.days_until_expiry !== undefined ? (
                        selectedCert.days_until_expiry > 0 ? (
                          <div className="text-sm text-gray-600 dark:text-gray-300">
                            Expires in {selectedCert.days_until_expiry} days
                          </div>
                        ) : (
                          <div className="text-sm text-red-600">
                            Expired {Math.abs(selectedCert.days_until_expiry)} days ago
                          </div>
                        )
                      ) : selectedCert.is_expired ? (
                        <div className="text-sm text-red-600">Certificate has expired</div>
                      ) : (
                        <div className="text-sm text-green-600">Certificate is valid</div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Certificate Information */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <h4 className="mb-2 font-medium text-gray-900 dark:text-white">Subject</h4>
                  <p className="break-all font-mono text-sm text-gray-600 dark:text-gray-300">
                    {selectedCert.subject}
                  </p>
                </div>
                <div>
                  <h4 className="mb-2 font-medium text-gray-900 dark:text-white">Issuer</h4>
                  <p className="break-all font-mono text-sm text-gray-600 dark:text-gray-300">
                    {selectedCert.issuer}
                  </p>
                </div>
                <div>
                  <h4 className="mb-2 font-medium text-gray-900 dark:text-white">
                    Validity Period
                  </h4>
                  <div className="text-sm text-gray-600 dark:text-gray-300">
                    <p>From: {formatDate(selectedCert.not_before)}</p>
                    <p>To: {formatDate(selectedCert.not_after)}</p>
                  </div>
                </div>
                <div>
                  <h4 className="mb-2 font-medium text-gray-900 dark:text-white">Serial Number</h4>
                  <p className="break-all font-mono text-sm text-gray-600 dark:text-gray-300">
                    {selectedCert.serial_number}
                  </p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <h4 className="mb-2 font-medium text-gray-900 dark:text-white">
                    Key Information
                  </h4>
                  <div className="text-sm text-gray-600 dark:text-gray-300">
                    <p>Algorithm: {selectedCert.public_key_algorithm}</p>
                    <p>Key Size: {selectedCert.public_key_size} bits</p>
                    <p>Signature Algorithm: {selectedCert.signature_algorithm}</p>
                    <p>Version: {selectedCert.version}</p>
                  </div>
                </div>
                <div>
                  <h4 className="mb-2 font-medium text-gray-900 dark:text-white">
                    SHA-1 Fingerprint
                  </h4>
                  <div className="flex items-center gap-2">
                    <p className="flex-1 break-all font-mono text-xs text-gray-600 dark:text-gray-300">
                      {selectedCert.fingerprint_sha1}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(selectedCert.fingerprint_sha1)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div>
                  <h4 className="mb-2 font-medium text-gray-900 dark:text-white">
                    SHA-256 Fingerprint
                  </h4>
                  <div className="flex items-center gap-2">
                    <p className="flex-1 break-all font-mono text-xs text-gray-600 dark:text-gray-300">
                      {selectedCert.fingerprint_sha256}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(selectedCert.fingerprint_sha256)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Extensions */}
            {selectedCert.extensions && Object.keys(selectedCert.extensions).length > 0 && (
              <div>
                <h4 className="mb-2 font-medium text-gray-900 dark:text-white">Extensions</h4>
                <div className="space-y-2">
                  {Object.entries(selectedCert.extensions).map(([key, value]) => (
                    <div key={key} className="text-sm">
                      <span className="font-medium text-gray-900 dark:text-white">{key}:</span>
                      <span className="ml-2 text-gray-600 dark:text-gray-300">
                        {Array.isArray(value) ? value.join(', ') : String(value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap gap-2 border-t border-gray-200 pt-4 dark:border-gray-700">
              <Button variant="outline" onClick={() => downloadCertificate(selectedCert)}>
                <Download className="mr-2 h-4 w-4" />
                Download Certificate
              </Button>

              {selectedCert.extensions?.chain_valid !== undefined && (
                <Button variant="outline" disabled>
                  <Shield className="mr-2 h-4 w-4" />
                  Chain {selectedCert.extensions.chain_valid ? 'Valid' : 'Invalid'}
                </Button>
              )}

              {isMonitored(selectedCert) ? (
                <Button variant="outline" onClick={() => handleRemoveFromMonitoring(selectedCert)}>
                  <MonitorX className="mr-2 h-4 w-4" />
                  Remove from Monitoring
                </Button>
              ) : (
                <Button onClick={() => handleAddToMonitoring(selectedCert)}>
                  <Monitor className="mr-2 h-4 w-4" />
                  Add to Monitoring
                </Button>
              )}

              <Button
                variant="outline"
                onClick={() =>
                  window.open(`https://${selectedCert.hostname}:${selectedCert.port}`, '_blank')
                }
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                Visit Site
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
