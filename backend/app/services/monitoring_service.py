"""
Monitoring Service for handling performance metrics, error tracking, and system health
"""

import asyncio
import json
import time
import hashlib
import logging
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from collections import defaultdict, deque
import psutil
import websockets
from websockets.exceptions import ConnectionClosed

logger = logging.getLogger(__name__)

class MonitoringService:
    def __init__(self):
        self.performance_metrics = deque(maxlen=10000)
        self.error_reports = deque(maxlen=5000)
        self.alerts = deque(maxlen=1000)
        self.log_entries = deque(maxlen=20000)
        self.backups = {}
        self.websocket_connections = set()
        self.maintenance_mode = False
        
        # Background tasks will be started when the service is used
        self._cleanup_task = None
        self._monitor_task = None

    def start_background_tasks(self):
        """Start background tasks if not already running"""
        try:
            if self._cleanup_task is None or self._cleanup_task.done():
                self._cleanup_task = asyncio.create_task(self.cleanup_old_data())
            if self._monitor_task is None or self._monitor_task.done():
                self._monitor_task = asyncio.create_task(self.monitor_system_health())
        except RuntimeError:
            # No event loop running, tasks will be started later
            pass

    async def process_performance_metrics(self, metrics: List[Dict], user_agent: str, url: str):
        """Process incoming performance metrics"""
        try:
            timestamp = int(time.time())
            
            for metric in metrics:
                metric_data = {
                    'timestamp': timestamp,
                    'name': metric.get('name'),
                    'value': metric.get('value'),
                    'tags': metric.get('tags', {}),
                    'unit': metric.get('unit'),
                    'user_agent': user_agent,
                    'url': url
                }
                
                self.performance_metrics.append(metric_data)
                
                # Check for threshold violations
                await self.check_performance_thresholds(metric_data)
                
            # Broadcast to WebSocket clients
            await self.broadcast_to_websockets({
                'type': 'metric_update',
                'metrics': list(metrics)
            })
            
        except Exception as e:
            logger.error(f"Failed to process performance metrics: {e}")

    async def get_performance_metrics(self, time_range: str = "1h", metric_name: Optional[str] = None):
        """Get performance metrics with optional filtering"""
        try:
            # Parse time range
            now = time.time()
            if time_range == "1h":
                start_time = now - 3600
            elif time_range == "24h":
                start_time = now - 86400
            elif time_range == "7d":
                start_time = now - 604800
            else:
                start_time = now - 3600
            
            # Filter metrics
            filtered_metrics = [
                m for m in self.performance_metrics
                if m['timestamp'] >= start_time and (
                    metric_name is None or m['name'] == metric_name
                )
            ]
            
            return {
                'metrics': filtered_metrics,
                'count': len(filtered_metrics),
                'timeRange': time_range
            }
            
        except Exception as e:
            logger.error(f"Failed to get performance metrics: {e}")
            return {'metrics': [], 'count': 0, 'timeRange': time_range}

    async def get_performance_summary(self):
        """Get performance metrics summary"""
        try:
            now = time.time()
            last_hour = now - 3600
            
            # Get recent metrics
            recent_metrics = [
                m for m in self.performance_metrics
                if m['timestamp'] >= last_hour
            ]
            
            # Group by metric name
            grouped_metrics = defaultdict(list)
            for metric in recent_metrics:
                grouped_metrics[metric['name']].append(metric['value'])
            
            # Calculate statistics
            summary = {}
            for name, values in grouped_metrics.items():
                if values:
                    summary[name] = {
                        'count': len(values),
                        'min': min(values),
                        'max': max(values),
                        'avg': sum(values) / len(values),
                        'latest': values[-1] if values else 0
                    }
            
            return {
                'summary': summary,
                'totalMetrics': len(recent_metrics),
                'timeRange': '1h'
            }
            
        except Exception as e:
            logger.error(f"Failed to get performance summary: {e}")
            return {'summary': {}, 'totalMetrics': 0, 'timeRange': '1h'}

    async def process_errors(self, errors: List[Dict]):
        """Process incoming error reports"""
        try:
            for error in errors:
                error_data = {
                    'id': error.get('id'),
                    'timestamp': error.get('timestamp'),
                    'type': error.get('type'),
                    'message': error.get('message'),
                    'stack': error.get('stack'),
                    'filename': error.get('filename'),
                    'lineno': error.get('lineno'),
                    'colno': error.get('colno'),
                    'user_agent': error.get('userAgent'),
                    'url': error.get('url'),
                    'user_id': error.get('userId'),
                    'session_id': error.get('sessionId'),
                    'breadcrumbs': error.get('breadcrumbs', []),
                    'context': error.get('context', {}),
                    'severity': error.get('severity'),
                    'fingerprint': error.get('fingerprint')
                }
                
                self.error_reports.append(error_data)
                
                # Create alert for critical errors
                if error_data['severity'] == 'critical':
                    await self.create_alert({
                        'type': 'error',
                        'severity': 'critical',
                        'title': f'Critical Error: {error_data["type"]}',
                        'message': error_data['message'],
                        'context': error_data
                    })
                
            # Broadcast to WebSocket clients
            await self.broadcast_to_websockets({
                'type': 'error_update',
                'errors': errors
            })
            
        except Exception as e:
            logger.error(f"Failed to process errors: {e}")

    async def get_errors(self, time_range: str = "1h", severity: Optional[str] = None, 
                        error_type: Optional[str] = None, limit: int = 100):
        """Get error reports with filtering"""
        try:
            # Parse time range
            now = time.time()
            if time_range == "1h":
                start_time = now - 3600
            elif time_range == "24h":
                start_time = now - 86400
            elif time_range == "7d":
                start_time = now - 604800
            else:
                start_time = now - 3600
            
            # Filter errors
            filtered_errors = []
            for error in self.error_reports:
                if error['timestamp'] >= start_time:
                    if severity and error['severity'] != severity:
                        continue
                    if error_type and error['type'] != error_type:
                        continue
                    filtered_errors.append(error)
            
            # Sort by timestamp (newest first) and limit
            filtered_errors.sort(key=lambda x: x['timestamp'], reverse=True)
            filtered_errors = filtered_errors[:limit]
            
            return {
                'errors': filtered_errors,
                'count': len(filtered_errors),
                'timeRange': time_range
            }
            
        except Exception as e:
            logger.error(f"Failed to get errors: {e}")
            return {'errors': [], 'count': 0, 'timeRange': time_range}

    async def get_error_summary(self):
        """Get error summary and statistics"""
        try:
            now = time.time()
            last_hour = now - 3600
            
            # Get recent errors
            recent_errors = [
                e for e in self.error_reports
                if e['timestamp'] >= last_hour
            ]
            
            # Calculate statistics
            total_errors = len(recent_errors)
            errors_by_type = defaultdict(int)
            errors_by_severity = defaultdict(int)
            top_errors = defaultdict(int)
            
            for error in recent_errors:
                errors_by_type[error['type']] += 1
                errors_by_severity[error['severity']] += 1
                top_errors[error['message']] += 1
            
            # Get top 10 errors
            top_errors_list = sorted(
                top_errors.items(), 
                key=lambda x: x[1], 
                reverse=True
            )[:10]
            
            return {
                'totalErrors': total_errors,
                'errorsByType': dict(errors_by_type),
                'errorsBySeverity': dict(errors_by_severity),
                'topErrors': [{'message': msg, 'count': count} for msg, count in top_errors_list],
                'timeRange': '1h'
            }
            
        except Exception as e:
            logger.error(f"Failed to get error summary: {e}")
            return {
                'totalErrors': 0,
                'errorsByType': {},
                'errorsBySeverity': {},
                'topErrors': [],
                'timeRange': '1h'
            }

    async def get_error_metrics(self):
        """Get error rate metrics"""
        try:
            now = time.time()
            last_hour = now - 3600
            
            # Count errors and total requests (approximated by metrics)
            recent_errors = len([
                e for e in self.error_reports
                if e['timestamp'] >= last_hour
            ])
            
            # Approximate total requests from performance metrics
            recent_requests = len([
                m for m in self.performance_metrics
                if m['timestamp'] >= last_hour and m['name'] in ['api_request', 'page_load']
            ])
            
            error_rate = recent_errors / max(recent_requests, 1) if recent_requests > 0 else 0
            
            return {
                'errorRate': error_rate,
                'totalErrors': recent_errors,
                'totalRequests': recent_requests,
                'timeRange': '1h'
            }
            
        except Exception as e:
            logger.error(f"Failed to get error metrics: {e}")
            return {'errorRate': 0, 'totalErrors': 0, 'totalRequests': 0, 'timeRange': '1h'}

    async def process_alert(self, alert_data: Dict):
        """Process an incoming alert"""
        try:
            alert = {
                'id': alert_data.get('id'),
                'timestamp': alert_data.get('timestamp'),
                'type': alert_data.get('type'),
                'severity': alert_data.get('severity'),
                'title': alert_data.get('title'),
                'message': alert_data.get('message'),
                'metric': alert_data.get('metric'),
                'value': alert_data.get('value'),
                'threshold': alert_data.get('threshold'),
                'context': alert_data.get('context', {}),
                'acknowledged': alert_data.get('acknowledged', False)
            }
            
            self.alerts.append(alert)
            
            # Broadcast to WebSocket clients
            await self.broadcast_to_websockets({
                'type': 'alert',
                'alert': alert
            })
            
        except Exception as e:
            logger.error(f"Failed to process alert: {e}")

    async def create_alert(self, alert_data: Dict):
        """Create a new alert"""
        try:
            alert = {
                'id': f"alert_{int(time.time())}_{hash(str(alert_data)) % 10000}",
                'timestamp': int(time.time()),
                'acknowledged': False,
                **alert_data
            }
            
            await self.process_alert(alert)
            
        except Exception as e:
            logger.error(f"Failed to create alert: {e}")

    async def get_alerts(self, severity: Optional[str] = None, 
                        acknowledged: Optional[bool] = None, limit: int = 50):
        """Get alerts with filtering"""
        try:
            filtered_alerts = []
            
            for alert in self.alerts:
                if severity and alert['severity'] != severity:
                    continue
                if acknowledged is not None and alert['acknowledged'] != acknowledged:
                    continue
                filtered_alerts.append(alert)
            
            # Sort by timestamp (newest first) and limit
            filtered_alerts.sort(key=lambda x: x['timestamp'], reverse=True)
            filtered_alerts = filtered_alerts[:limit]
            
            return {
                'alerts': filtered_alerts,
                'count': len(filtered_alerts)
            }
            
        except Exception as e:
            logger.error(f"Failed to get alerts: {e}")
            return {'alerts': [], 'count': 0}

    async def acknowledge_alert(self, alert_id: str):
        """Acknowledge an alert"""
        try:
            for alert in self.alerts:
                if alert['id'] == alert_id:
                    alert['acknowledged'] = True
                    
                    # Broadcast update
                    await self.broadcast_to_websockets({
                        'type': 'alert_acknowledged',
                        'alertId': alert_id
                    })
                    return
            
            raise ValueError(f"Alert {alert_id} not found")
            
        except Exception as e:
            logger.error(f"Failed to acknowledge alert: {e}")
            raise

    async def process_logs(self, logs: List[Dict]):
        """Process incoming log entries"""
        try:
            for log in logs:
                log_data = {
                    'id': log.get('id'),
                    'timestamp': log.get('timestamp'),
                    'level': log.get('level'),
                    'message': log.get('message'),
                    'category': log.get('category'),
                    'source': log.get('source'),
                    'user_id': log.get('userId'),
                    'session_id': log.get('sessionId'),
                    'url': log.get('url'),
                    'user_agent': log.get('userAgent'),
                    'context': log.get('context', {}),
                    'tags': log.get('tags', []),
                    'fingerprint': log.get('fingerprint')
                }
                
                self.log_entries.append(log_data)
                
                # Create alert for fatal logs
                if log_data['level'] == 'fatal':
                    await self.create_alert({
                        'type': 'error',
                        'severity': 'critical',
                        'title': f'Fatal Error in {log_data["category"]}',
                        'message': log_data['message'],
                        'context': log_data
                    })
                
        except Exception as e:
            logger.error(f"Failed to process logs: {e}")

    async def get_logs(self, level: Optional[str] = None, category: Optional[str] = None,
                      time_range: str = "1h", search: Optional[str] = None, limit: int = 100):
        """Get log entries with filtering"""
        try:
            # Parse time range
            now = time.time()
            if time_range == "1h":
                start_time = now - 3600
            elif time_range == "24h":
                start_time = now - 86400
            elif time_range == "7d":
                start_time = now - 604800
            else:
                start_time = now - 3600
            
            # Filter logs
            filtered_logs = []
            for log in self.log_entries:
                if log['timestamp'] >= start_time:
                    if level and log['level'] != level:
                        continue
                    if category and log['category'] != category:
                        continue
                    if search and search.lower() not in log['message'].lower():
                        continue
                    filtered_logs.append(log)
            
            # Sort by timestamp (newest first) and limit
            filtered_logs.sort(key=lambda x: x['timestamp'], reverse=True)
            filtered_logs = filtered_logs[:limit]
            
            return {
                'logs': filtered_logs,
                'count': len(filtered_logs),
                'timeRange': time_range
            }
            
        except Exception as e:
            logger.error(f"Failed to get logs: {e}")
            return {'logs': [], 'count': 0, 'timeRange': time_range}

    async def analyze_logs(self, group_by: str = "level", time_range: str = "1h"):
        """Analyze log patterns"""
        try:
            # Parse time range
            now = time.time()
            if time_range == "1h":
                start_time = now - 3600
            elif time_range == "24h":
                start_time = now - 86400
            elif time_range == "7d":
                start_time = now - 604800
            else:
                start_time = now - 3600
            
            # Get recent logs
            recent_logs = [
                log for log in self.log_entries
                if log['timestamp'] >= start_time
            ]
            
            # Group logs
            grouped = defaultdict(int)
            for log in recent_logs:
                key = log.get(group_by, 'unknown')
                grouped[key] += 1
            
            return {
                'analysis': dict(grouped),
                'totalLogs': len(recent_logs),
                'groupBy': group_by,
                'timeRange': time_range
            }
            
        except Exception as e:
            logger.error(f"Failed to analyze logs: {e}")
            return {'analysis': {}, 'totalLogs': 0, 'groupBy': group_by, 'timeRange': time_range}

    async def get_system_health(self):
        """Get system health information"""
        try:
            # CPU usage
            cpu_percent = psutil.cpu_percent(interval=1)
            
            # Memory usage
            memory = psutil.virtual_memory()
            
            # Disk usage
            disk = psutil.disk_usage('/')
            
            # Network stats
            network = psutil.net_io_counters()
            
            # Process info
            process = psutil.Process()
            process_memory = process.memory_info()
            
            health_data = {
                'status': 'healthy',
                'timestamp': int(time.time()),
                'system': {
                    'cpu_percent': cpu_percent,
                    'memory': {
                        'total': memory.total,
                        'available': memory.available,
                        'percent': memory.percent,
                        'used': memory.used
                    },
                    'disk': {
                        'total': disk.total,
                        'used': disk.used,
                        'free': disk.free,
                        'percent': (disk.used / disk.total) * 100
                    },
                    'network': {
                        'bytes_sent': network.bytes_sent,
                        'bytes_recv': network.bytes_recv,
                        'packets_sent': network.packets_sent,
                        'packets_recv': network.packets_recv
                    }
                },
                'process': {
                    'memory_rss': process_memory.rss,
                    'memory_vms': process_memory.vms,
                    'cpu_percent': process.cpu_percent()
                },
                'maintenance_mode': self.maintenance_mode
            }
            
            # Determine overall health status
            if (cpu_percent > 90 or memory.percent > 90 or 
                (disk.used / disk.total) > 0.95):
                health_data['status'] = 'degraded'
            
            return health_data
            
        except Exception as e:
            logger.error(f"Failed to get system health: {e}")
            return {
                'status': 'unhealthy',
                'timestamp': int(time.time()),
                'error': str(e)
            }

    async def check_database_health(self):
        """Check database health (placeholder)"""
        try:
            # This would typically check database connectivity
            # For now, return a simple health check
            return {
                'status': 'healthy',
                'timestamp': int(time.time()),
                'connections': {
                    'active': 1,
                    'idle': 0,
                    'total': 1
                }
            }
        except Exception as e:
            logger.error(f"Database health check failed: {e}")
            return {
                'status': 'unhealthy',
                'timestamp': int(time.time()),
                'error': str(e)
            }

    async def store_backup(self, backup_data: Dict):
        """Store backup data"""
        try:
            backup_id = backup_data.get('id')
            self.backups[backup_id] = backup_data
            
            logger.info(f"Backup {backup_id} stored successfully")
            
        except Exception as e:
            logger.error(f"Failed to store backup: {e}")
            raise

    async def list_backups(self, user_id: Optional[str] = None):
        """List available backups"""
        try:
            backups = list(self.backups.values())
            
            if user_id:
                backups = [
                    b for b in backups 
                    if b.get('metadata', {}).get('userId') == user_id
                ]
            
            # Sort by timestamp (newest first)
            backups.sort(key=lambda x: x.get('timestamp', 0), reverse=True)
            
            return backups
            
        except Exception as e:
            logger.error(f"Failed to list backups: {e}")
            return []

    async def get_backup(self, backup_id: str):
        """Get specific backup"""
        try:
            return self.backups.get(backup_id)
        except Exception as e:
            logger.error(f"Failed to get backup: {e}")
            return None

    async def enable_maintenance_mode(self):
        """Enable maintenance mode"""
        try:
            self.maintenance_mode = True
            
            # Broadcast to WebSocket clients
            await self.broadcast_to_websockets({
                'type': 'maintenance_mode',
                'enabled': True
            })
            
            logger.info("Maintenance mode enabled")
            
        except Exception as e:
            logger.error(f"Failed to enable maintenance mode: {e}")
            raise

    async def disable_maintenance_mode(self):
        """Disable maintenance mode"""
        try:
            self.maintenance_mode = False
            
            # Broadcast to WebSocket clients
            await self.broadcast_to_websockets({
                'type': 'maintenance_mode',
                'enabled': False
            })
            
            logger.info("Maintenance mode disabled")
            
        except Exception as e:
            logger.error(f"Failed to disable maintenance mode: {e}")
            raise

    async def get_maintenance_status(self):
        """Get maintenance mode status"""
        return {
            'maintenanceMode': self.maintenance_mode,
            'timestamp': int(time.time())
        }

    async def check_performance_thresholds(self, metric_data: Dict):
        """Check if performance metrics exceed thresholds"""
        try:
            thresholds = {
                'lcp': {'warning': 2500, 'critical': 4000},
                'fid': {'warning': 100, 'critical': 300},
                'cls': {'warning': 0.1, 'critical': 0.25},
                'ttfb': {'warning': 600, 'critical': 1000},
                'memory_used': {'warning': 50 * 1024 * 1024, 'critical': 100 * 1024 * 1024}
            }
            
            metric_name = metric_data['name']
            metric_value = metric_data['value']
            
            if metric_name in thresholds:
                threshold = thresholds[metric_name]
                
                if metric_value > threshold['critical']:
                    await self.create_alert({
                        'type': 'performance',
                        'severity': 'critical',
                        'title': f'Critical Performance Issue: {metric_name}',
                        'message': f'{metric_name} is {metric_value}, exceeding critical threshold',
                        'metric': metric_name,
                        'value': metric_value,
                        'threshold': threshold['critical'],
                        'context': metric_data
                    })
                elif metric_value > threshold['warning']:
                    await self.create_alert({
                        'type': 'performance',
                        'severity': 'medium',
                        'title': f'Performance Warning: {metric_name}',
                        'message': f'{metric_name} is {metric_value}, exceeding warning threshold',
                        'metric': metric_name,
                        'value': metric_value,
                        'threshold': threshold['warning'],
                        'context': metric_data
                    })
                    
        except Exception as e:
            logger.error(f"Failed to check performance thresholds: {e}")

    async def monitor_system_health(self):
        """Background task to monitor system health"""
        while True:
            try:
                health = await self.get_system_health()
                
                # Check for system issues
                if health['status'] == 'degraded':
                    await self.create_alert({
                        'type': 'performance',
                        'severity': 'high',
                        'title': 'System Performance Degraded',
                        'message': 'System resources are running high',
                        'context': health
                    })
                
                # Sleep for 60 seconds before next check
                await asyncio.sleep(60)
                
            except Exception as e:
                logger.error(f"System health monitoring failed: {e}")
                await asyncio.sleep(60)

    async def cleanup_old_data(self):
        """Background task to cleanup old monitoring data"""
        while True:
            try:
                now = time.time()
                cutoff_time = now - (7 * 24 * 3600)  # 7 days
                
                # Clean up old performance metrics
                self.performance_metrics = deque(
                    [m for m in self.performance_metrics if m['timestamp'] > cutoff_time],
                    maxlen=10000
                )
                
                # Clean up old error reports
                self.error_reports = deque(
                    [e for e in self.error_reports if e['timestamp'] > cutoff_time],
                    maxlen=5000
                )
                
                # Clean up old log entries
                self.log_entries = deque(
                    [l for l in self.log_entries if l['timestamp'] > cutoff_time],
                    maxlen=20000
                )
                
                # Clean up old alerts (keep for 30 days)
                alert_cutoff = now - (30 * 24 * 3600)
                self.alerts = deque(
                    [a for a in self.alerts if a['timestamp'] > alert_cutoff],
                    maxlen=1000
                )
                
                logger.info("Completed monitoring data cleanup")
                
                # Sleep for 1 hour before next cleanup
                await asyncio.sleep(3600)
                
            except Exception as e:
                logger.error(f"Data cleanup failed: {e}")
                await asyncio.sleep(3600)

    async def handle_websocket_connection(self, websocket):
        """Handle WebSocket connection for real-time monitoring"""
        try:
            self.websocket_connections.add(websocket)
            logger.info(f"WebSocket client connected. Total connections: {len(self.websocket_connections)}")
            
            # Send initial data
            await websocket.send(json.dumps({
                'type': 'connection_established',
                'timestamp': int(time.time())
            }))
            
            # Keep connection alive
            async for message in websocket:
                try:
                    data = json.loads(message)
                    # Handle client messages if needed
                    logger.debug(f"Received WebSocket message: {data}")
                except json.JSONDecodeError:
                    logger.warning(f"Invalid JSON received from WebSocket client: {message}")
                    
        except ConnectionClosed:
            logger.info("WebSocket client disconnected")
        except Exception as e:
            logger.error(f"WebSocket error: {e}")
        finally:
            self.websocket_connections.discard(websocket)
            logger.info(f"WebSocket client removed. Total connections: {len(self.websocket_connections)}")

    async def broadcast_to_websockets(self, data: Dict):
        """Broadcast data to all connected WebSocket clients"""
        if not self.websocket_connections:
            return
        
        message = json.dumps(data)
        disconnected = set()
        
        for websocket in self.websocket_connections:
            try:
                await websocket.send(message)
            except ConnectionClosed:
                disconnected.add(websocket)
            except Exception as e:
                logger.error(f"Failed to send WebSocket message: {e}")
                disconnected.add(websocket)
        
        # Remove disconnected clients
        self.websocket_connections -= disconnected