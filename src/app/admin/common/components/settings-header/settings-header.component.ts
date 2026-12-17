import {Component, OnInit } from '@angular/core';
import {Title} from '@angular/platform-browser';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { applicationIcon, bellIcon, ClarityIcons, ClrIcon } from '@clr/angular';

@Component({
    selector: 'visa-settings-admin-header',
    styleUrls: ['./settings-header.component.scss'],
    templateUrl: './settings-header.component.html',
    imports: [ClrIcon, RouterLink, RouterLinkActive],
})
export class SettingsHeaderComponent implements OnInit {

    constructor(private router: Router, private titleService: Title) {
        ClarityIcons.addIcons(bellIcon, applicationIcon);
    }

    public ngOnInit(): void {
        if (!this.titleService.getTitle().endsWith(`Settings | Admin | VISA`)) {
            this.titleService.setTitle(`Settings | Admin | VISA`);
        }
    }
}
