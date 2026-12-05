
import { CommonModule } from '@angular/common';
import { Component, computed, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { RoleWisePermissionModalComponent } from './role-wise-permission-modal/role-wise-permission-modal.component';
import { CmsApiService } from '../../../../services/cms-api-service.service';

interface Role {
  id: string;
  name: string;
}

@Component({
  selector: 'app-role-wise-permission',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RoleWisePermissionModalComponent
  ],
  templateUrl: './role-wise-permission.component.html'
})
export class RoleWisePermissionComponent implements OnInit {

  roles = signal<Role[]>([]);
  search = signal('');

  isLoading = signal(false);

  showPermissionModal = signal(false);
  selectedRoleId = signal('');
  selectedRoleName = signal('');

  filteredRoles = computed(() => {
    const term = this.search().trim().toLowerCase();

    if (!term) {
      return this.roles();
    }

    return this.roles().filter(role =>
      role.name.toLowerCase().includes(term)
    );
  });

  constructor(
    private api: CmsApiService,
    private toastr: ToastrService
  ) { }

  ngOnInit(): void {
    this.loadRoles();
  }

  // Load roles
  loadRoles(): void {
    this.isLoading.set(true);

    this.api.GetRequest('RoleManagment/GetRoles')
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (res: any) => {
          const list = Array.isArray(res)
            ? res
            : res?.data ?? res?.result ?? [];

          this.roles.set(
            list.map((item: any) => ({
              id: String(
                item.id ??
                item.Id ??
                item.roleId ??
                item.RoleId ??
                ''
              ),
              name: String(
                item.name ??
                item.roleName ??
                item.RoleName ??
                ''
              )
            })).filter((role: Role) => role.id && role.name)
          );
        },
        error: () => {
          this.toastr.error('Unable to load roles.');
        }
      });
  }

  // Open permission modal for selected role
  openPermissionModal(role: Role): void {
    this.selectedRoleId.set(role.id);
    this.selectedRoleName.set(role.name);
    this.showPermissionModal.set(true);
  }

  // Close permission modal
  closePermissionModal(): void {
    this.showPermissionModal.set(false);
    this.selectedRoleId.set('');
    this.selectedRoleName.set('');
  }

  // Called after permissions are saved successfully
  onPermissionSaved(): void {
    this.closePermissionModal();
  }
}
