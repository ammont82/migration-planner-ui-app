import {
  ChartExportProvider,
  useChartExport,
} from "@openshift-migration-advisor/shared-components";
import {
  Alert,
  AlertActionCloseButton,
  AlertGroup,
  Bullseye,
  Button,
  Content,
  ContentVariants,
  Flex,
  FlexItem,
  List,
  ListItem,
  Spinner,
  Stack,
  StackItem,
  Tab,
  TabContent,
  TabContentBody,
  Tabs,
  TabTitleText,
} from "@patternfly/react-core";
import { RhUiAddCircleIcon } from "@patternfly/react-icons";
import { useEffect } from "react";
import { Link } from "react-router-dom";

import { formatAssessmentDateTime } from "../../../lib/common/Time";
import { routes } from "../../../routing/Routes";
import { RVTOOL_MODAL_IS_OPEN_PARAM } from "../../assessment/view-models/useCreateRvtoolsAssessmentViewModel";
import { useUpdateRVToolsAssessmentViewModel } from "../../assessment/view-models/useUpdateRvtoolsAssessmentViewModel";
import UpdateRvtoolsAssessmentModal from "../../assessment/views/create-rvtools/UpdateRvtoolsAssessmentModal";
import { AppPage } from "../../core/components/AppPage";
import { HOME_TAB_LABELS } from "../../home/constants";
import { useReportPageViewModel2 } from "../view-models/useReportPageViewModel2";
import Dashboard from "./assessment-report/Dashboard";
import InventoryDetailsPanel from "./assessment-report/InventoryDetailsPanel";
import { ReportInventorySummary } from "./assessment-report/ReportInventorySummary";
import { ReportSourceStatus } from "./assessment-report/ReportSourceStatus";
import { DeployOvaBanner } from "./DeployOvaBanner";
import { ExportReportButton } from "./ExportReportButton";
import { ManualEnvironmentDetailsPanel } from "./manual-environment/ManualEnvironmentDetailsPanel";
import type { ReportContentTab } from "./migration-recommendations/types";
import { RecommendationsTabContent } from "./RecommendationsTabContent";
import { ReportFilterBar2 } from "./ReportFilterBar2";
import { RvtoolsUploadWarning } from "./rvtools/RvtoolsUploadWarning";

const ReportPage2Content: React.FC = () => {
  const vm = useReportPageViewModel2();
  const { invalidateSavedSizing } = vm;
  const rvtoolsVm = useUpdateRVToolsAssessmentViewModel(vm.assessment?.id);
  const charts = useChartExport();

  useEffect(() => {
    if (rvtoolsVm.successMessage) {
      invalidateSavedSizing();
    }
  }, [invalidateSavedSizing, rvtoolsVm.successMessage]);

  if (vm.isInitialLoading) {
    return (
      <Bullseye>
        <Spinner size="lg" />
      </Bullseye>
    );
  }

  if (!vm.assessment) {
    return (
      <AppPage
        breadcrumbs={[
          {
            key: 1,
            children: "Migration advisor",
          },
          {
            key: 2,
            to: routes.assessments,
            children: HOME_TAB_LABELS.assessments,
          },
          { key: 3, children: "Assessment not found", isActive: true },
        ]}
        title="Assessment details"
      >
        <Stack hasGutter>
          <StackItem>
            <Content component={ContentVariants.p}>
              The requested assessment was not found.
            </Content>
          </StackItem>
          <StackItem>
            <Link to={routes.assessments}>
              <Button variant="primary">Back to assessments</Button>
            </Link>
          </StackItem>
        </Stack>
      </AppPage>
    );
  }

  const hasTopPageAlerts = Boolean(vm.error) || Boolean(charts?.exportError);

  return (
    <>
      {rvtoolsVm.successMessage ? (
        <AlertGroup
          isToast
          isLiveRegion
          aria-label="RVTools file upload notifications"
        >
          <Alert
            variant="success"
            title={rvtoolsVm.successMessage}
            timeout={6000}
            onTimeout={rvtoolsVm.dismissSuccess}
            actionClose={
              <AlertActionCloseButton onClose={rvtoolsVm.dismissSuccess} />
            }
          />
        </AlertGroup>
      ) : null}
      <AppPage
        breadcrumbs={[
          {
            key: 1,
            children: "Migration advisor",
          },
          {
            key: 2,
            to: routes.assessments,
            children: HOME_TAB_LABELS.assessments,
          },
          {
            key: 3,
            children: vm.title,
            isActive: true,
          },
        ]}
        title={vm.title}
        caption={
          <Stack>
            <StackItem>
              <ReportSourceStatus sourceType={vm.assessment.sourceType} />
            </StackItem>
            <StackItem>
              <p>
                Presenting the information we were able to fetch from the
                discovery process
              </p>
            </StackItem>
            <StackItem>
              <p>
                <strong>Data collected on:</strong>{" "}
                {formatAssessmentDateTime(vm.assessment.data.collectionTime)}
              </p>
            </StackItem>
            <StackItem>
              <p>
                <strong>Imported to console:</strong>{" "}
                {formatAssessmentDateTime(vm.assessment.data.createdAt)}
              </p>
            </StackItem>
            <StackItem>
              <ReportInventorySummary reportCounts={vm.reportCounts} />
            </StackItem>
          </Stack>
        }
        alerts={
          hasTopPageAlerts ? (
            <Stack hasGutter>
              {vm.error ? (
                <Stack hasGutter>
                  <StackItem>
                    <Alert
                      variant="danger"
                      isInline
                      title="Could not load inventory data"
                    >
                      {vm.error.message}
                    </Alert>
                  </StackItem>
                </Stack>
              ) : null}
              {charts?.exportError ? (
                <StackItem>
                  <Alert
                    variant="danger"
                    isInline
                    title="Export failed"
                    actionClose={
                      <AlertActionCloseButton
                        onClose={charts.clearExportError}
                      />
                    }
                  >
                    <p>{charts.exportError}</p>
                  </Alert>
                </StackItem>
              ) : null}
            </Stack>
          ) : undefined
        }
        headerActions={
          <Flex
            alignItems={{ default: "alignItemsCenter" }}
            gap={{ default: "gapSm" }}
          >
            {vm.assessment.sourceType === "rvtools" && (
              <FlexItem>
                <Button
                  variant="primary"
                  icon={<RhUiAddCircleIcon />}
                  onClick={rvtoolsVm.openRVtoolAssessmentModal}
                >
                  Add RVTools files
                </Button>
              </FlexItem>
            )}
            <FlexItem>
              <ExportReportButton
                documentTitle={vm.title}
                pdfExtraPages={vm.pdfExtraPages}
              />
            </FlexItem>
          </Flex>
        }
      >
        <Stack hasGutter>
          <RvtoolsUploadWarning
            onAddRvtoolsFiles={rvtoolsVm.openRVtoolAssessmentModal}
          />
          {vm.missingMetrics.length > 0 ? (
            <StackItem>
              <Alert
                variant="warning"
                isInline
                title="Limited recommendation: required metrics are missing."
              >
                <Stack hasGutter>
                  <StackItem>
                    <p>
                      Add the following to improve accuracy and create a new
                      assessment:
                    </p>
                    <List>
                      {vm.missingMetrics.map((metric) => (
                        <ListItem key={metric}>{metric}</ListItem>
                      ))}
                    </List>
                  </StackItem>
                  <StackItem>
                    <Link
                      to={`${routes.assessments}?${RVTOOL_MODAL_IS_OPEN_PARAM}=true`}
                    >
                      Create a new assessment
                    </Link>
                  </StackItem>
                </Stack>
              </Alert>
            </StackItem>
          ) : null}
        </Stack>

        {vm.assessment.sourceType === "rvtools" && <DeployOvaBanner />}

        <Tabs
          activeKey={vm.activeReportTab}
          onSelect={(_event, tabIndex) => {
            vm.setActiveReportTab(tabIndex as ReportContentTab);
          }}
          aria-label="Assessment report sections"
        >
          <Tab
            eventKey="report"
            title={<TabTitleText>Migration report</TabTitleText>}
            tabContentId="assessment-report-panel"
          />
          <Tab
            eventKey="inventory-details"
            title={<TabTitleText>Inventory details</TabTitleText>}
            tabContentId="assessment-inventory-details-panel"
          />
          <Tab
            eventKey="manual-details"
            title={<TabTitleText>Manual environment details</TabTitleText>}
            tabContentId="assessment-manual-details-panel"
          />
          <Tab
            eventKey="recommendations"
            title={<TabTitleText>Migration recommendations</TabTitleText>}
            tabContentId="assessment-recommendations-panel"
          />
        </Tabs>

        <TabContent
          eventKey="report"
          id="assessment-report-panel"
          activeKey={vm.activeReportTab}
          hidden={vm.activeReportTab !== "report"}
          aria-label="Migration report"
        >
          <TabContentBody>
            <Stack hasGutter>
              <StackItem>
                <ReportFilterBar2 filters={vm.filters} />
              </StackItem>
              <StackItem>
                {vm.isDisplayLoading ? (
                  <Bullseye>
                    <Spinner size="lg" />
                  </Bullseye>
                ) : vm.reportDisplay ? (
                  <Dashboard
                    infra={vm.reportDisplay.inventory.data.infra}
                    vms={vm.reportDisplay.inventory.data.vms}
                    cpuCores={vm.reportDisplay.inventory.data.vms.cpuCores}
                    ramGB={vm.reportDisplay.inventory.data.vms.ramGB}
                    clusters={vm.inventoryDetails?.clusters}
                    isAggregateView={vm.reportDisplay.scope !== "cluster"}
                    vcenterId={vm.reportDisplay.vcenterId}
                    vcenterVersion={vm.reportDisplay.vcenterVersion}
                  />
                ) : (
                  <Bullseye>
                    <Content component={ContentVariants.p}>
                      No data is available for the selected inventory.
                    </Content>
                  </Bullseye>
                )}
              </StackItem>
            </Stack>
          </TabContentBody>
        </TabContent>
        <TabContent
          eventKey="inventory-details"
          id="assessment-inventory-details-panel"
          activeKey={vm.activeReportTab}
          hidden={vm.activeReportTab !== "inventory-details"}
          aria-label="Inventory details"
        >
          <TabContentBody>
            <Stack hasGutter>
              <StackItem>
                <ReportFilterBar2 filters={vm.filters} />
              </StackItem>
              <StackItem>
                {vm.isDisplayLoading ? (
                  <Bullseye>
                    <Spinner size="lg" />
                  </Bullseye>
                ) : vm.reportDisplay ? (
                  <InventoryDetailsPanel
                    infra={vm.reportDisplay.inventory.data.infra}
                    clusters={vm.inventoryDetails?.clusters}
                    isAggregateView={
                      vm.inventoryDetails?.isAggregateView ??
                      vm.reportDisplay.scope !== "cluster"
                    }
                    clusterFound={vm.inventoryDetails?.clusterFound ?? true}
                    showClusterDetails={
                      vm.reportDisplay.scope === "vcenter" ||
                      vm.reportDisplay.scope === "cluster"
                    }
                    vcenterId={vm.reportDisplay.vcenterId}
                    vcenterVersion={vm.reportDisplay.vcenterVersion}
                  />
                ) : (
                  <Bullseye>
                    <Content component={ContentVariants.p}>
                      No data is available for the selected inventory.
                    </Content>
                  </Bullseye>
                )}
              </StackItem>
            </Stack>
          </TabContentBody>
        </TabContent>
        <TabContent
          eventKey="manual-details"
          id="assessment-manual-environment-panel"
          activeKey={vm.activeReportTab}
          hidden={vm.activeReportTab !== "manual-details"}
          aria-label="Manual environment details"
        >
          <TabContentBody>
            <ManualEnvironmentDetailsPanel />
          </TabContentBody>
        </TabContent>
        <TabContent
          eventKey="recommendations"
          id="assessment-recommendations-panel"
          activeKey={vm.activeReportTab}
          hidden={vm.activeReportTab !== "recommendations"}
          aria-label="Migration recommendations"
        >
          <TabContentBody>
            {vm.reportDisplay && (
              <RecommendationsTabContent
                assessmentId={vm.assessment.id}
                reportDisplay={vm.reportDisplay}
                sizingClusterId={
                  vm.reportDisplay.scope === "cluster"
                    ? vm.filters.selectedClusterOption.id
                    : "all"
                }
                sizingPdfExportScope={vm.sizingPdfExportScope}
                recommendationToolOptions={vm.recommendationToolOptions}
                onSizingCalculated={vm.onSizingCalculated}
              />
            )}
          </TabContentBody>
        </TabContent>
      </AppPage>
      {rvtoolsVm.isOpen && (
        <UpdateRvtoolsAssessmentModal
          isOpen={rvtoolsVm.isOpen}
          onCancel={rvtoolsVm.onCancel}
          onClose={rvtoolsVm.closeRVtoolAssessmentModal}
          onSubmit={rvtoolsVm.onSubmit}
          onClearError={rvtoolsVm.onClearError}
          onFileRemoved={rvtoolsVm.onFileRemoved}
          isLoading={rvtoolsVm.isLoading}
          hasError={rvtoolsVm.hasError}
          errorMessage={rvtoolsVm.errorMessage}
          filesStatusByKey={rvtoolsVm.filesStatusByKey}
        />
      )}
    </>
  );
};

ReportPage2Content.displayName = "ReportPage2Content";

const ReportPage2: React.FC = () => (
  <ChartExportProvider>
    <ReportPage2Content />
  </ChartExportProvider>
);

ReportPage2.displayName = "ReportPage2";

export default ReportPage2;
