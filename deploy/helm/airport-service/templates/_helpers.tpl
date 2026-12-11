{{- define "airport.fullname" -}}
{{- if contains .Chart.Name .Release.Name -}}
{{- .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- printf "%s-%s" .Release.Name .Chart.Name | trunc 63 | trimSuffix "-" -}}
{{- end -}}
{{- end -}}

{{- define "airport.labels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version }}
{{- end -}}

{{- define "airport.selector" -}}
app.kubernetes.io/name: {{ .root.Chart.Name }}
app.kubernetes.io/instance: {{ .root.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end -}}

{{- define "airport.image" -}}
{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}
{{- end -}}

{{- define "airport.frontendImage" -}}
{{ .Values.frontend.image.repository }}:{{ .Values.frontend.image.tag | default .Values.image.tag | default .Chart.AppVersion }}
{{- end -}}

{{- define "airport.secretName" -}}
{{- if .Values.secrets.create -}}{{ include "airport.fullname" . }}-secrets{{- else -}}{{ .Values.secrets.existingSecret }}{{- end -}}
{{- end -}}

{{/* Environment shared by the web pods and the migration job. */}}
{{- define "airport.env" -}}
envFrom:
  - configMapRef:
      name: {{ include "airport.fullname" . }}-config
  - secretRef:
      name: {{ include "airport.secretName" . }}
{{- end -}}

{{/* Wait until the database answers (and, with migrated=true, has every migration). */}}
{{- define "airport.waitForDb" -}}
- name: wait-for-db
  image: {{ include "airport.image" .root }}
  imagePullPolicy: {{ .root.Values.image.pullPolicy }}
  command: ["python", "manage.py", "wait_for_db", "--timeout", "900"{{ if .migrated }}, "--migrated"{{ end }}]
  {{- include "airport.env" .root | nindent 2 }}
  securityContext: {{- toYaml .root.Values.securityContext | nindent 4 }}
  resources:
    requests: {cpu: 10m, memory: 64Mi}
    limits: {memory: 192Mi}
{{- end -}}
